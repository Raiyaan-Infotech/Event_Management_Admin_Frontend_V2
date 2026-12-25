'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiMessage, type StudioProperty } from '@/hooks/use-app-studio';
import { dartApi, useSaveLibraryRow, type StudioComponentRow } from '@/hooks/use-app-studio-library';
import { FilePick, FormDialog, LibraryPanel } from './shared';

const KINDS: [StudioProperty['kind'], string][] = [
    ['text', 'Words'], ['number', 'Number'], ['color', 'Colour'], ['choice', 'Choice from a list'], ['toggle', 'On / off'], ['icon', 'Icon'], ['image', 'Picture'],
];
const GROUPS = ['Content', 'Layout', 'Appearance', 'Typography'];
const selectClass = 'h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

/** A setting while it is being edited: everything as typed. */
interface Row { uid: number; key: string; label: string; kind: StudioProperty['kind']; group: string; min: string; max: string; options: string; def: string; hidden?: boolean }
const toRow = (p: StudioProperty, uid: number): Row => ({
    uid, key: p.key, label: p.label, kind: p.kind, group: p.group, hidden: p.hidden,
    min: String(p.min ?? 0), max: String(p.max ?? 100), options: (p.options ?? []).join(', '), def: p.default === undefined ? '' : String(p.default),
});
const fromRow = (r: Row) => ({
    key: r.key.trim(), label: r.label.trim(), kind: r.kind, group: r.group,
    ...(r.kind === 'number' ? { min: Number(r.min), max: Number(r.max) } : {}),
    ...(r.kind === 'choice' ? { options: r.options.split(',').map((o) => o.trim()).filter(Boolean) } : {}),
    default: r.def.trim() || null,
});

function SettingRow({ row, locked, onChange, onRemove }: { row: Row; locked: boolean; onChange: (r: Row) => void; onRemove: () => void }) {
    const id = `setting-${row.uid}`;
    const field = (key: keyof Row, label: string, placeholder = '') => (
        <div className="space-y-1">
            <Label htmlFor={`${id}-${key}`} className="text-xs">{label}</Label>
            <Input id={`${id}-${key}`} className="h-9" placeholder={placeholder} value={String(row[key] ?? '')} onChange={(e) => onChange({ ...row, [key]: e.target.value })} />
        </div>
    );
    const noDefault = row.kind === 'icon' || row.kind === 'image';
    if (locked) {
        return (
            <div className="grid items-end gap-3 sm:grid-cols-2">
                <p className="text-sm">{row.label} <span className="text-xs text-muted-foreground">({row.key}{row.kind === 'number' ? `, ${row.min} to ${row.max}` : row.kind === 'choice' ? `: ${row.options}` : ''})</span></p>
                {field('def', `Starting value of ${row.label.toLowerCase()}`)}
            </div>
        );
    }
    return (
        <div className="space-y-3 rounded-md border border-border p-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {field('label', 'Label', 'e.g. Glow colour')}
                {field('key', 'Key in the JSON', 'e.g. glowColor')}
                <div className="space-y-1">
                    <Label htmlFor={`${id}-kind`} className="text-xs">Kind</Label>
                    <select id={`${id}-kind`} className={selectClass} value={row.kind} onChange={(e) => onChange({ ...row, kind: e.target.value as Row['kind'], def: '' })}>
                        {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                </div>
                <div className="space-y-1">
                    <Label htmlFor={`${id}-group`} className="text-xs">Shown under</Label>
                    <select id={`${id}-group`} className={selectClass} value={row.group} onChange={(e) => onChange({ ...row, group: e.target.value })}>
                        {GROUPS.map((g) => <option key={g}>{g}</option>)}
                    </select>
                </div>
            </div>
            <div className="flex flex-wrap items-end gap-3">
                {row.kind === 'number' ? <>{field('min', 'Smallest')}{field('max', 'Largest')}</> : null}
                {row.kind === 'choice' ? <div className="min-w-56 flex-1">{field('options', 'Choices, with commas', 'round, square')}</div> : null}
                {noDefault ? null : field('def', 'Starting value', row.kind === 'color' ? '#FFFFFF' : row.kind === 'toggle' ? 'true or false' : 'optional')}
                <Button type="button" variant="ghost" size="icon" className="ml-auto" aria-label={`Remove setting ${row.label || row.key}`} onClick={onRemove}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
            </div>
        </div>
    );
}

function ComponentForm({ component, onClose }: { component: StudioComponentRow | null; onClose: () => void }) {
    const save = useSaveLibraryRow('components');
    const queryClient = useQueryClient();
    const locked = !!component?.is_builtin;
    const nextUid = useRef(100);
    const [form, setForm] = useState({
        type_key: component?.type_key ?? '',
        label: component?.label ?? '',
        category: component?.category ?? 'My components',
        description: component?.description ?? '',
        can_hold_children: !!component?.can_hold_children,
        min_app_version: component?.min_app_version ?? '2.0.0',
        status: component?.status ?? 'planned',
    });
    const [rows, setRows] = useState<Row[]>(() => (component?.properties ?? []).map(toRow));
    const [dart, setDart] = useState<File | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [sendingDart, setSendingDart] = useState(false);
    const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

    const submit = async () => {
        if (!form.label.trim()) return setError('Give the component a name.');
        if (!component && !form.type_key.trim()) return setError('Give the component a type, e.g. dress_code.');
        setError(null);
        const properties = rows.map(fromRow);
        const body = locked
            ? { label: form.label, category: form.category, description: form.description, properties }
            : { ...form, can_hold_children: form.can_hold_children ? 1 : 0, properties, ...(component ? {} : { behaviour: {} }) };
        try {
            const saved = await save.mutateAsync({ id: component?.id ?? null, body });
            if (dart) {
                setSendingDart(true);
                try {
                    await dartApi.upload(saved.data.component.id, dart);
                } catch (e) {
                    // The component itself is saved: say so, and keep a new one from being added twice.
                    if (component) return setError(`Saved, but not the .dart file: ${apiMessage(e, 'try again.')}`);
                    const { toast } = await import('@/lib/toast');
                    toast.error(`The component is saved, but not its .dart file: ${apiMessage(e, 'try again from Edit.')}`);
                } finally {
                    setSendingDart(false);
                    void queryClient.invalidateQueries({ queryKey: ['app-studio-themes'] });
                }
            }
            onClose();
        } catch (e) {
            setError(apiMessage(e, 'Could not save the component.'));
        }
    };

    const removeDart = async () => {
        try {
            await dartApi.remove(component!.id);
            void queryClient.invalidateQueries({ queryKey: ['app-studio-themes'] });
            onClose();
        } catch (e) {
            setError(apiMessage(e, 'Could not remove the file.'));
        }
    };

    return (
        <FormDialog
            wide
            title={component ? `Edit ${component.label}` : 'Add component'}
            description={locked
                ? 'A built-in component: change its name, group and starting values. New ones apply to components added from now on.'
                : 'Describes a component to the builder. The app can draw it only after a developer has built it in the app.'}
            error={error}
            saving={save.isPending || sendingDart}
            onClose={onClose}
            onSubmit={() => void submit()}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor="c-label">Name</Label>
                    <Input id="c-label" maxLength={60} placeholder="e.g. Dress code" value={form.label} onChange={(e) => set({ label: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="c-type">Type in the JSON</Label>
                    <Input id="c-type" maxLength={40} disabled={!!component} placeholder="e.g. dress_code" value={form.type_key} onChange={(e) => set({ type_key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })} />
                    {component ? null : <p className="text-xs text-muted-foreground">Cannot be changed later. Must match the app&rsquo;s code.</p>}
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="c-group">Group in the builder</Label>
                    <Input id="c-group" maxLength={60} value={form.category} onChange={(e) => set({ category: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="c-desc">What it is for</Label>
                    <Input id="c-desc" maxLength={300} placeholder="optional; also read by JSON tools" value={form.description} onChange={(e) => set({ description: e.target.value })} />
                </div>
                {locked ? null : (
                    <>
                        <div className="space-y-1.5">
                            <Label htmlFor="c-status">Status</Label>
                            <select id="c-status" className={selectClass} value={form.status} onChange={(e) => set({ status: e.target.value as 'ready' | 'planned' })}>
                                <option value="planned">Planned: the app cannot draw it yet</option>
                                <option value="ready">Ready: the app can draw it</option>
                            </select>
                            <p className="text-xs text-muted-foreground">A theme with a planned component can be saved, not published.</p>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="c-version">First app version that has it</Label>
                            <Input id="c-version" maxLength={14} value={form.min_app_version} onChange={(e) => set({ min_app_version: e.target.value })} />
                        </div>
                        <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
                            <Checkbox checked={form.can_hold_children} onCheckedChange={(v) => set({ can_hold_children: v === true })} />
                            <span>Other components can be placed inside it</span>
                        </label>
                    </>
                )}
            </div>

            <div className="space-y-3">
                <h3 className="text-sm font-semibold">{locked ? 'Starting values' : 'Settings'}</h3>
                {rows.filter((r) => !r.hidden && !(locked && ['icon', 'image', 'items', 'menuIcons'].includes(r.kind))).map((r) => (
                    <SettingRow
                        key={r.uid}
                        row={r}
                        locked={locked}
                        onChange={(next) => setRows((all) => all.map((x) => (x.uid === r.uid ? next : x)))}
                        onRemove={() => setRows((all) => all.filter((x) => x.uid !== r.uid))}
                    />
                ))}
                {locked ? null : (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => { nextUid.current += 1; const uid = nextUid.current; setRows((all) => [...all, { uid, key: '', label: '', kind: 'text', group: 'Content', min: '0', max: '100', options: '', def: '' }]); }}
                    >
                        <Plus className="mr-1.5 h-4 w-4" /> Add setting
                    </Button>
                )}
            </div>

            <div className="space-y-2">
                <FilePick
                    label="Dart file, optional"
                    hint="Kept for developers to read and download, up to 200 KB. Uploading it does not add the component to the app."
                    accept=".dart"
                    file={dart}
                    current={component?.dart_name ?? undefined}
                    onPick={setDart}
                />
                {component?.dart_name ? (
                    <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" asChild>
                            <a href={dartApi.href(component.id)} download><Download className="mr-1.5 h-4 w-4" /> Download</a>
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => void removeDart()}>Remove file</Button>
                    </div>
                ) : null}
            </div>
        </FormDialog>
    );
}

export default function ComponentsPanel() {
    return (
        <LibraryPanel
            kind="components"
            asSection
            title="Components"
            description="Shared by all themes: the pieces the builder offers and the settings each one has. Switch one off to hide it from the builder."
            noun="component"
            emptyText="No components yet."
            nameOf={(c) => c.label}
            canDelete={(c) => !c.is_builtin}
            groupOf={(c) => c.category}
            renderRow={(c) => (
                <>
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {c.label}
                        <code className="text-xs font-normal text-muted-foreground">{c.type_key}</code>
                        {c.is_builtin ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">Built-in</span> : null}
                        {c.status === 'planned' ? <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-normal">Planned</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {c.description ? `${c.description} · ` : ''}{c.properties.filter((p) => !p.hidden).length} settings · app {c.min_app_version} or newer{c.dart_name ? ` · ${c.dart_name}` : ''}
                    </p>
                </>
            )}
            renderForm={(component, close) => <ComponentForm component={component} onClose={close} />}
        />
    );
}
