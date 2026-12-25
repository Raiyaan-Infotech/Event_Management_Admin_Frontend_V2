'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, CircleAlert, FileArchive, Loader2, Upload } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { apiMessage } from '@/hooks/use-app-studio';
import { fontFaceCss, fontFamilyOf, iconFamilyOf, useIconGlyphs, useLibrary } from '@/hooks/use-app-studio-library';
import {
    useCheckLibraryZip, useImportLibraryZip, useProjectLibrary, type ComponentMatch, type LibraryCheck, type PartStatus, type ProjectLibrary,
} from '@/hooks/use-app-studio-project-library';
import { PaletteStrip as Strip } from '../../_components/palette-strip';
import ComponentsPanel from './components-panel';

const MAX_BYTES = 4 * 1024 * 1024;
const WEIGHTS: Record<string, string> = { 400: 'Regular', 500: 'Medium', 700: 'Bold' };
const LABELS: Record<PartStatus, string> = { new: 'New', changed: 'Changed', same: 'No change' };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const weightNames = (list: string[]) => list.map((w) => WEIGHTS[w] ?? w).join(', ');
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const Status = ({ value }: { value: PartStatus }) => (
    <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs', value === 'new' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : value === 'changed' ? 'bg-amber-400/15 text-amber-800 dark:text-amber-400' : 'bg-muted text-muted-foreground')}>
        {LABELS[value]}
    </span>
);

function Components({ list }: { list: ComponentMatch }) {
    const known = list.match.length + list.different.length;
    return (
        <div className="space-y-1.5 text-sm">
            <p>{plural(known, 'component')} the portal and the app can draw.</p>
            {list.unknown.length ? <p><b className="font-medium">Needs a developer and a new app:</b> {list.unknown.join(', ')}. These are not offered in themes.</p> : null}
            {list.different.length ? (
                <div>
                    <p>Different settings in the ZIP. The portal keeps its own:</p>
                    <ul className="list-disc pl-5 text-muted-foreground">{list.different.slice(0, 8).map((d) => <li key={d.type}>{d.type}: {d.notes}</li>)}</ul>
                </div>
            ) : null}
            {list.missing.length ? <p>Not in the ZIP, still available: {list.missing.join(', ')}.</p> : null}
        </div>
    );
}

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="border-t border-border pt-4">
        <h3 className="mb-2 text-sm font-semibold">{title}</h3>
        {children}
    </section>
);

function Summary({ check }: { check: LibraryCheck }) {
    return (
        <div className="space-y-4">
            <p className="text-sm">
                <b>{check.library.project || check.library.name || check.file_name}</b>{check.library.version ? <>, version <b>{check.library.version}</b></> : null}
                {check.current_version ? <span className="text-muted-foreground">. In use now: {check.current_version}</span> : null}
            </p>
            {check.problems.length ? (
                <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm">
                    <p className="flex items-center gap-2 font-medium text-destructive"><CircleAlert className="h-4 w-4 shrink-0" /> This ZIP cannot be used yet. Nothing was saved.</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-9">{check.problems.map((p) => <li key={p} className="break-words">{p}</li>)}</ul>
                </div>
            ) : null}
            {check.fonts.length ? (
                <Part title="Fonts">
                    <ul className="space-y-1.5 text-sm">
                        {check.fonts.map((f) => (
                            <li key={f.slot} className="flex items-center justify-between gap-3">
                                <span className="min-w-0"><b className="font-medium">{f.name}</b> <span className="text-muted-foreground">for {f.slot === 'heading' ? 'headings' : 'body text'} · {weightNames(f.weights)}</span></span>
                                <Status value={f.status} />
                            </li>
                        ))}
                    </ul>
                </Part>
            ) : null}
            {check.icons ? (
                <Part title="Icons">
                    <div className="flex items-start justify-between gap-3 text-sm">
                        <div className="min-w-0">
                            <p><b className="font-medium">{plural(check.icons.count, 'icon')}</b> <span className="text-muted-foreground">in {check.icons.name}</span></p>
                            {check.icons.added ? <p className="text-muted-foreground">{check.icons.added} added</p> : null}
                            {check.icons.removed ? <p className="text-muted-foreground">{check.icons.removed} no longer there: {check.icons.removed_names.join(', ')}{check.icons.removed > check.icons.removed_names.length ? '…' : ''}</p> : null}
                        </div>
                        <Status value={check.icons.status} />
                    </div>
                </Part>
            ) : null}
            {check.palettes.length ? (
                <Part title="Colour sets">
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {check.palettes.map((p) => (
                            <li key={p.key} className="space-y-1 text-sm">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="min-w-0 truncate font-medium">{p.name}{p.is_default ? <span className="font-normal text-muted-foreground"> · for new themes</span> : null}</span>
                                    <Status value={p.status} />
                                </div>
                                <Strip colors={p.light} label={`${p.name}, light`} />
                                {p.dark ? <Strip colors={p.dark} label={`${p.name}, dark`} /> : null}
                            </li>
                        ))}
                    </ul>
                </Part>
            ) : null}
            {check.removed.length ? (
                <Part title="Not in this version">
                    <ul className="list-disc space-y-1 pl-5 text-sm">
                        {check.removed.map((r) => <li key={r.kind + r.name}>{r.kind === 'font' ? 'Font' : 'Colour set'} {r.name}: {r.used_by.length ? 'kept, because themes use it' : 'hidden from the builder, not deleted'}</li>)}
                    </ul>
                </Part>
            ) : null}
            {check.components.match.length || check.components.unknown.length || check.components.different.length ? <Part title="Components"><Components list={check.components} /></Part> : null}
            {check.notes.length ? (
                <Part title="Good to know">
                    <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{check.notes.map((n) => <li key={n} className="break-words">{n}</li>)}</ul>
                </Part>
            ) : null}
        </div>
    );
}

const usersOf = (check: LibraryCheck) => {
    const parts = [...check.fonts, ...check.palettes, ...(check.icons ? [check.icons] : [])].filter((p) => p.status === 'changed');
    return [...new Set(parts.flatMap((p) => p.used_by))];
};

/** Choose → the server checks → summary → save. Nothing is saved before the last button. */
function UploadDialog({ hasLibrary, onClose }: { hasLibrary: boolean; onClose: () => void }) {
    const input = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [licence, setLicence] = useState(false);
    const [accepted, setAccepted] = useState(false);
    const check = useCheckLibraryZip();
    const save = useImportLibraryZip();
    const result = check.data;
    const busy = check.isPending || save.isPending;

    const run = (next: File) => {
        setAccepted(false);
        setLicence(false);
        check.reset();
        setError(null);
        setFile(next);
        if (!next.name.toLowerCase().endsWith('.zip')) return setError('Choose a .zip file.');
        if (next.size > MAX_BYTES) return setError('The ZIP is too large (at most 4 MB).');
        check.mutate(next, { onError: (e) => setError(apiMessage(e, 'The ZIP could not be checked. Try again.')) });
    };
    const submit = () => {
        if (!file || !result || save.isPending) return;
        setError(null);
        save.mutate({ file, token: result.token, accept: accepted }, {
            onSuccess: onClose,
            onError: (e) => {
                const status = (e as { response?: { status?: number } }).response?.status;
                setError(status ? apiMessage(e, 'The library could not be saved. Try again.') : 'No answer from the server. Close this and look at the version on the page before you try again.');
                // Something changed since the check: the summary is no longer true.
                if (status === 409) check.reset();
            },
        });
    };
    const affected = result ? usersOf(result) : [];
    const ready = result?.can_import && licence && (!result.confirm.length || accepted);

    return (
        <Dialog open onOpenChange={(o) => !o && !save.isPending && onClose()}>
            <DialogContent className="flex max-h-[90dvh] max-w-2xl flex-col gap-0 p-0">
                <DialogHeader className="border-b border-border py-5 pl-6 pr-16">
                    <DialogTitle>{hasLibrary ? 'Upload new version' : 'Upload library ZIP'}</DialogTitle>
                    <DialogDescription>For the whole project, not one theme. The ZIP is checked first; nothing is saved until you press Save library.</DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
                    <input ref={input} type="file" accept=".zip" aria-label="Library ZIP" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(f); }} />
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => input.current?.click()}
                        className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-md border border-dashed border-border px-3 py-2 text-left text-sm hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    >
                        <FileArchive className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className={cn('min-w-0 flex-1 truncate', !file && 'text-muted-foreground')}>{file ? file.name : 'Choose the library ZIP (at most 4 MB)'}</span>
                        {file ? <span className="shrink-0 text-xs font-medium text-primary">Choose another</span> : null}
                    </button>
                    {check.isPending ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking the ZIP…</p> : null}
                    {result ? <Summary check={result} /> : null}
                    {result?.can_import ? (
                        <div className="space-y-3 border-t border-border pt-4 text-sm">
                            {affected.length ? <p>Changed parts are used by {affected.slice(0, 3).map((n) => `"${n}"`).join(', ')}{affected.length > 3 ? ` and ${affected.length - 3} more` : ''}. Guests see the change only after you press Update in the theme.</p> : null}
                            {result.confirm.length ? (
                                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2.5">
                                    <p className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" /> Please read first</p>
                                    <ul className="mt-1.5 list-disc space-y-1 pl-9">{result.confirm.map((c) => <li key={c}>{c}</li>)}</ul>
                                    <label className="mt-3 flex items-start gap-2.5"><Checkbox className="mt-0.5" checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} /><span>Yes, continue with this ZIP</span></label>
                                </div>
                            ) : null}
                            <label className="flex items-start gap-2.5"><Checkbox className="mt-0.5" checked={licence} onCheckedChange={(v) => setLicence(v === true)} /><span>I may use these fonts and icons inside a mobile app</span></label>
                        </div>
                    ) : null}
                    {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
                </div>
                <DialogFooter className="border-t border-border px-6 py-4">
                    <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Cancel</Button>
                    {file && !result && !check.isPending && error ? <Button type="button" variant="outline" onClick={() => run(file)}>Check again</Button> : null}
                    <Button type="button" disabled={!ready || busy} onClick={submit}>
                        {save.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}{save.isPending ? 'Saving…' : 'Save library'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function Current({ library }: { library: ProjectLibrary }) {
    const { heading_font: heading, body_font: body, icons } = library;
    const { data: glyphs } = useIconGlyphs(icons);
    const fonts = [heading, body].filter((f) => f !== null);
    const sections = 'space-y-3 p-5';
    return (
        <Card className="divide-y divide-border">
            <style>{fontFaceCss(fonts, icons)}</style>
            <div className="p-5">
                <p className="text-lg font-semibold">{library.project ?? library.name} <span className="font-normal text-muted-foreground">version {library.version}</span></p>
                <p className="mt-1 break-words text-sm text-muted-foreground">Uploaded {when(library.uploaded_at)}{library.uploaded_by ? ` by ${library.uploaded_by}` : ''} · {library.file_name}</p>
            </div>
            <div className="grid divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                <div className={sections}>
                    <h2 className="text-sm font-semibold">Fonts</h2>
                    {[[heading, 'Headings'], [body, 'Body text']].map(([f, use]) => (f && typeof f !== 'string' ? (
                        <div key={String(use)}>
                            <p className="text-2xl leading-snug" style={{ fontFamily: `"${fontFamilyOf(f)}"`, fontWeight: use === 'Headings' ? 700 : 400 }}>{f.name}</p>
                            <p className="text-xs text-muted-foreground">{String(use)} · {weightNames(f.weights)}</p>
                        </div>
                    ) : null))}
                </div>
                <div className={sections}>
                    <h2 className="text-sm font-semibold">{plural(icons?.icon_count ?? 0, 'icon')}</h2>
                    {icons ? (
                        <div className="flex flex-wrap gap-3 text-xl leading-none" style={{ fontFamily: `"${iconFamilyOf(icons)}"` }}>
                            {Object.entries(glyphs ?? {}).slice(0, 24).map(([name, code]) => <span key={name} title={name} role="img" aria-label={name}>{String.fromCodePoint(code)}</span>)}
                        </div>
                    ) : null}
                </div>
            </div>
            <div className={sections}>
                <h2 className="text-sm font-semibold">{plural(library.palettes.length, 'colour set')}</h2>
                <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                    {library.palettes.map((p) => (
                        <li key={p.id} className="space-y-1">
                            <p className="text-sm font-medium">{p.name}{p.is_default ? <span className="font-normal text-muted-foreground"> · for new themes</span> : p.is_active ? null : <span className="font-normal text-muted-foreground"> · switched off</span>}</p>
                            <Strip colors={p.light} label={`${p.name}, light`} />
                            {p.dark ? <Strip colors={p.dark} label={`${p.name}, dark`} /> : null}
                        </li>
                    ))}
                </ul>
            </div>
            <div className={sections}>
                <h2 className="text-sm font-semibold">Components in this ZIP</h2>
                <Components list={library.components} />
            </div>
        </Card>
    );
}

const showAt = (node: HTMLElement | null) => node?.scrollIntoView({ block: 'start' });

export default function ProjectPanel({ atComponents }: { atComponents?: boolean }) {
    const { data: library, isLoading, isError, error, refetch } = useProjectLibrary();
    // Asked for together with the library, not after it.
    const { isLoading: listing } = useLibrary('components');
    const [uploading, setUploading] = useState(false);
    const button = (
        <Button onClick={() => setUploading(true)}><Upload className="mr-1.5 h-4 w-4" /> {library ? 'Upload new version' : 'Upload library ZIP'}</Button>
    );
    return (
        <>
            <PageHeader
                title="Project library"
                description="Shared by all themes: one ZIP with the fonts, icons and colours every new theme starts with, and the components themes are built from."
                action={library ? button : undefined}
            />
            {isLoading ? <Skeleton className="h-72 rounded-xl" /> : isError ? (
                <Card className="space-y-3 p-8 text-center">
                    <p className="text-sm">{apiMessage(error, 'The library could not be loaded.')}</p>
                    <Button variant="outline" onClick={() => void refetch()}>Try again</Button>
                </Card>
            ) : library ? (
                <>
                    <Current library={library} />
                    <p className="mt-4 text-sm text-muted-foreground">Next: <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/admin/home-screen-templates/create">create a theme</Link> with this library.</p>
                </>
            ) : (
                <Card className="flex flex-col items-center gap-3 p-10 text-center">
                    <p className="font-semibold">No library uploaded yet</p>
                    <p className="max-w-md text-sm text-muted-foreground">Upload the project&apos;s library ZIP once. You see what is in it before anything is saved, and you can upload a newer version later.</p>
                    {button}
                </Card>
            )}
            {/* ?tab=components scrolls here once the part above and the list have their height. */}
            {isLoading ? null : (
                <section ref={atComponents && !listing ? showAt : undefined} id="components" aria-label="Components" className="mt-8 scroll-mt-20 border-t border-border pt-4">
                    <ComponentsPanel />
                </section>
            )}
            {uploading ? <UploadDialog hasLibrary={!!library} onClose={() => setUploading(false)} /> : null}
        </>
    );
}
