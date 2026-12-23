'use client';

/**
 * The theme JSON (2026-12-23): drop a .json file, choose it, or paste it. The server checks it at
 * once and lists every problem; nothing is saved here. Used by Create Theme, by Content (a new
 * JSON for a theme) and by the App Studio tab of a theme that has no design yet.
 */

import { useCallback, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, CircleAlert, CircleCheck, Clipboard, ClipboardPaste, Download, FileJson, Info, Loader2, RefreshCw, Trash2, Upload, UploadCloud } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { apiMessage, appStudioApi, useAppStudioCatalog, type StudioCheck } from '@/hooks/use-app-studio';
import { checkImport } from '../../app-studio/_components/import-design';
import { SectionTitle } from './theme-fields';
import { formatSize } from './theme-ui';

const MAX_BYTES = 1024 * 1024;
const problem = (message: string): StudioCheck => ({ valid: false, errors: [message], warnings: [], design: null });

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
/** "1 screen, 8 components" */
export const designSize = (design: Record<string, unknown> | null | undefined) => {
    const screens = (design?.screens ?? []) as { widgets: unknown[] }[];
    return `${plural(screens.length, 'screen')}, ${plural(screens.reduce((n, s) => n + s.widgets.length, 0), 'component')}`;
};

/**
 * The JSON and what the server said about it. A changed text is not checked any more. `own` = the
 * look (theme part) of the design it replaces, kept where the JSON names none.
 */
export function useThemeJson(own?: Record<string, unknown> | null) {
    const { data: catalog } = useAppStudioCatalog();
    const [text, setTextState] = useState('');
    const [file, setFile] = useState<{ name: string; size: number } | null>(null);
    const [check, setCheck] = useState<StudioCheck | null>(null);
    const [checking, setChecking] = useState(false);
    // The answer to an older text must not land on a newer one.
    const turn = useRef(0);

    const setText = (value: string) => {
        turn.current += 1;
        setTextState(value);
        setFile(null);
        setCheck(null);
        setChecking(false);
    };

    const run = async (value: string) => {
        const mine = ++turn.current;
        setCheck(null);
        setChecking(true);
        let answer: StudioCheck;
        try {
            answer = own
                ? await checkImport(value, own, catalog?.library ?? null, (schema) => appStudioApi.validate(schema))
                : await appStudioApi.validate(value, true);
        } catch (e) {
            answer = problem(apiMessage(e, 'The JSON could not be checked. Try again.'));
        }
        if (mine !== turn.current) return;
        setCheck(answer);
        setChecking(false);
    };

    const loadFile = async (picked: File) => {
        setText('');
        setFile({ name: picked.name, size: picked.size });
        if (!/\.json$/i.test(picked.name) && picked.type !== 'application/json') setCheck(problem('This is not a .json file. Choose the theme JSON file.'));
        else if (picked.size > MAX_BYTES) setCheck(problem('The file is too large (at most 1 MB).'));
        else {
            const mine = turn.current;
            const value = await picked.text();
            if (mine !== turn.current) return;
            setTextState(value);
            await run(value);
        }
    };

    /** Problems the server found when saving, although the check was good. */
    const refuse = (errors: string[]) => setCheck({ valid: false, errors, warnings: [], design: null });

    return { text, setText, file, check, checking, run, loadFile, refuse, ready: !!check?.valid, empty: !text && !file };
}
export type ThemeJson = ReturnType<typeof useThemeJson>;

export function ThemeJsonField({ json, disabled, required, children }: { json: ThemeJson; disabled?: boolean; required?: boolean; children?: React.ReactNode }) {
    const id = useId();
    const fileInput = useRef<HTMLInputElement>(null);
    const [formatOpen, setFormatOpen] = useState(false);
    const [pasting, setPasting] = useState(false);
    const [dragging, setDragging] = useState(false);
    const { data: catalog } = useAppStudioCatalog();
    const { check, checking, text, file } = json;
    const paste = pasting && !file;
    const choose = () => fileInput.current?.click();

    return (
        <div
            className="space-y-3"
            onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped && !disabled) void json.loadFile(dropped);
            }}
        >
            <SectionTitle icon={FileJson}>Theme JSON {required ? <span className="text-destructive">*</span> : null}</SectionTitle>
            {children}
            <input
                ref={fileInput}
                type="file"
                hidden
                aria-label="Theme JSON file"
                accept=".json,application/json"
                onChange={(e) => {
                    const picked = e.target.files?.[0];
                    e.target.value = '';
                    if (picked) void json.loadFile(picked);
                }}
            />

            {catalog && !catalog.library ? (
                <Alert variant="warning" role="status">
                    <Info aria-hidden />
                    <AlertTitle>No project library is uploaded yet</AlertTitle>
                    <AlertDescription>
                        Its fonts, icons and colours are used by every theme. Upload the ZIP once, before you copy the format or create a theme.{' '}
                        <Link href="/admin/app-studio/library" target="_blank" className="font-semibold underline underline-offset-2">Open Project library</Link>
                    </AlertDescription>
                </Alert>
            ) : null}

            {file ? (
                <div className={cn('flex flex-wrap items-center gap-3 rounded-lg border p-3', dragging ? 'border-primary bg-primary/5' : 'border-border')}>
                    <FileJson className="h-8 w-8 shrink-0 text-primary" aria-hidden />
                    <div className="min-w-0 flex-1 basis-32">
                        <p className="break-all text-sm font-medium">{file.name}</p>
                        <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
                    </div>
                    <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={choose}><RefreshCw className="mr-1.5 h-4 w-4" /> Replace</Button>
                        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => json.setText('')} className="text-destructive"><Trash2 className="mr-1.5 h-4 w-4" /> Remove</Button>
                    </div>
                </div>
            ) : paste ? (
                <div className="space-y-2">
                    <Label htmlFor={id} className="sr-only">Theme JSON text</Label>
                    <Textarea
                        id={id}
                        value={text}
                        disabled={disabled}
                        autoFocus
                        spellCheck={false}
                        aria-describedby={`${id}-result`}
                        placeholder='{ "schemaVersion": 1, "screens": [ … ] }'
                        onChange={(e) => {
                            json.setText(e.target.value);
                            if ((e.nativeEvent as InputEvent).inputType === 'insertFromPaste') void json.run(e.target.value);
                        }}
                        className={cn('h-56 resize-y font-mono text-xs', check && !check.valid && 'border-destructive')}
                    />
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant={json.ready ? 'outline' : 'default'} disabled={disabled || checking || !text.trim()} onClick={() => void json.run(text)}>
                            <Check className="mr-1.5 h-4 w-4" /> Check
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => { json.setText(''); setPasting(false); }}>
                            {text ? 'Remove' : 'Use a file instead'}
                        </Button>
                    </div>
                </div>
            ) : (
                <div className={cn('flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-10 text-center', dragging ? 'border-primary bg-primary/5' : 'border-border')}>
                    <UploadCloud className="h-9 w-9 text-primary" aria-hidden />
                    <p className="text-sm font-medium">Drag and drop the theme .json file here</p>
                    <Button type="button" disabled={disabled} onClick={choose} className="mt-2"><Upload className="mr-2 h-4 w-4" /> Upload JSON</Button>
                    <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => setPasting(true)}><ClipboardPaste className="mr-1.5 h-4 w-4" /> Paste JSON</Button>
                    <p className="text-xs text-muted-foreground">Maximum size: 1 MB</p>
                </div>
            )}

            <div id={`${id}-result`} data-json-result aria-live="polite" className="space-y-3 empty:hidden">
                {checking ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking the JSON…</p> : null}
                {check && !check.valid ? (
                    <Alert variant="destructive" role="presentation">
                        <CircleAlert aria-hidden />
                        <AlertTitle>{plural(check.errors.length, 'problem')}. Nothing was saved.</AlertTitle>
                        <AlertDescription>
                            <ul className="max-h-64 list-disc space-y-1 overflow-y-auto pl-4">
                                {check.errors.map((m, i) => <li key={i} className="break-words">{m}</li>)}
                            </ul>
                        </AlertDescription>
                    </Alert>
                ) : null}
                {check?.valid ? (
                    <Alert variant="success" role="presentation">
                        <CircleCheck aria-hidden />
                        <AlertTitle className="mb-0">The JSON is good: {designSize(check.design)}.</AlertTitle>
                    </Alert>
                ) : null}
                {check?.warnings.length ? (
                    <Alert variant="warning" role="presentation">
                        <Info aria-hidden />
                        <AlertTitle>Please note</AlertTitle>
                        <AlertDescription>
                            <ul className="max-h-64 list-disc space-y-1 overflow-y-auto pl-4">
                                {check.warnings.map((m) => <li key={m} className="break-words">{m}</li>)}
                            </ul>
                        </AlertDescription>
                    </Alert>
                ) : null}
            </div>

            <button type="button" onClick={() => setFormatOpen(true)} className="rounded text-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                See the format
            </button>
            <FormatDialog open={formatOpen} onOpenChange={setFormatOpen} noLibrary={!!catalog && !catalog.library} />
        </div>
    );
}

function FormatDialog({ open, onOpenChange, noLibrary }: { open: boolean; onOpenChange: (open: boolean) => void; noLibrary: boolean }) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Theme JSON format</DialogTitle>
                    <DialogDescription>Give this to the AI or tool that writes the design. It lists every component, icon, colour and rule it may use.</DialogDescription>
                </DialogHeader>
                {open ? <Format noLibrary={noLibrary} /> : null}
            </DialogContent>
        </Dialog>
    );
}

/** Mounted with the dialog, so it always shows the library as it is now. */
function Format({ noLibrary }: { noLibrary: boolean }) {
    const [state, setState] = useState<{ text?: string; error?: string }>({});
    const asked = useRef(false);
    const load = useCallback(async () => {
        setState({});
        try {
            setState({ text: JSON.stringify(await appStudioApi.format({}), null, 2) });
        } catch (e) {
            setState({ error: apiMessage(e, 'The format could not be loaded. Try again.') });
        }
    }, []);
    const start = useCallback((node: HTMLDivElement | null) => {
        if (!node || asked.current) return;
        asked.current = true;
        void load();
    }, [load]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(state.text!);
            toast.success('Format copied');
        } catch {
            toast.error('Copy is not available here. Use Download.');
        }
    };
    const download = () => {
        const url = URL.createObjectURL(new Blob([state.text!], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'eventinvit-theme-json-format.json';
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div ref={start} className="min-w-0 space-y-3">
            {noLibrary ? <p className="text-sm text-amber-800 dark:text-amber-400">No project library is uploaded yet, so this shows only the built-in icons and no colours. Upload it first, then copy the format.</p> : null}
            {state.error ? (
                <p role="alert" className="text-sm text-destructive">{state.error} <button type="button" className="font-semibold underline" onClick={() => void load()}>Try again</button></p>
            ) : (
                <>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" disabled={!state.text} onClick={() => void copy()}><Clipboard className="mr-1.5 h-4 w-4" /> Copy format</Button>
                        <Button type="button" variant="outline" disabled={!state.text} onClick={download}><Download className="mr-1.5 h-4 w-4" /> Download</Button>
                    </div>
                    <pre tabIndex={0} aria-label="Format" className="h-[50vh] overflow-auto rounded-md border border-border bg-muted/50 p-3 text-xs">{state.text ?? 'Loading…'}</pre>
                </>
            )}
        </div>
    );
}
