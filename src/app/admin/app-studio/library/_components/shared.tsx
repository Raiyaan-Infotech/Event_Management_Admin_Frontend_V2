'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Loader2, PenSquare, Plus, Trash2, Upload } from 'lucide-react';
import { DeleteDialog } from '@/components/common/delete-dialog';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { apiMessage } from '@/hooks/use-app-studio';
import { useDeleteLibraryRow, useLibrary, useSwitchLibraryRow, type LibraryKind, type LibraryRows } from '@/hooks/use-app-studio-library';

interface PanelProps<K extends LibraryKind> {
    kind: K;
    title: string;
    description: string;
    /** "font", "icon library"… for buttons and messages. */
    noun: string;
    emptyText: string;
    nameOf: (row: LibraryRows[K]) => string;
    canDelete?: (row: LibraryRows[K]) => boolean;
    renderRow: (row: LibraryRows[K]) => ReactNode;
    /** The add / edit form; `row` is null when adding. */
    renderForm: (row: LibraryRows[K] | null, close: () => void) => ReactNode;
    /** Splits the list under headings. */
    groupOf?: (row: LibraryRows[K]) => string;
    /** Part of a page that has its own title. */
    asSection?: boolean;
}

const usedText = (names: string[]) =>
    names.slice(0, 3).map((n) => `"${n}"`).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '');

/** List + add / edit / on-off / delete, the same for the four sections. */
export function LibraryPanel<K extends LibraryKind>({
    kind, title, description, noun, emptyText, nameOf, canDelete, renderRow, renderForm, groupOf, asSection,
}: PanelProps<K>) {
    const { data: rows, isLoading, isError, error, refetch } = useLibrary(kind);
    const switchRow = useSwitchLibraryRow(kind);
    const deleteRow = useDeleteLibraryRow(kind);
    const [editing, setEditing] = useState<LibraryRows[K] | 'new' | null>(null);
    const [deleting, setDeleting] = useState<LibraryRows[K] | null>(null);
    const close = () => setEditing(null);

    const addButton = <Button onClick={() => setEditing('new')}><Plus className="mr-1.5 h-4 w-4" /> Add {noun}</Button>;
    const groups = new Map<string, LibraryRows[K][]>();
    for (const row of rows ?? []) {
        const name = groupOf ? groupOf(row) : '';
        groups.set(name, [...(groups.get(name) ?? []), row]);
    }

    const GroupTitle = asSection ? 'h3' : 'h2';

    return (
        <>
            {asSection ? (
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
                    <div className="min-w-0 max-w-2xl space-y-0.5">
                        <h2 className="text-lg font-semibold">{title}</h2>
                        <p className="text-sm text-muted-foreground">{description}</p>
                    </div>
                    {addButton}
                </div>
            ) : <PageHeader title={title} description={description} action={addButton} />}
            {isLoading ? (
                <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
            ) : isError ? (
                <Card className="space-y-3 p-8 text-center">
                    <p className="text-sm">{apiMessage(error, 'The list could not be loaded.')}</p>
                    <Button variant="outline" onClick={() => void refetch()}>Try again</Button>
                </Card>
            ) : !rows?.length ? (
                <Card className="flex flex-col items-center gap-3 p-10 text-center">
                    <p className="font-semibold">Nothing here yet</p>
                    <p className="max-w-md text-sm text-muted-foreground">{emptyText}</p>
                    {addButton}
                </Card>
            ) : (
                [...groups].map(([group, list]) => (
                    <section key={group} className="mb-5">
                        {group ? <GroupTitle className="mb-2 text-sm font-semibold text-muted-foreground">{group}</GroupTitle> : null}
                        <Card className="divide-y divide-border">
                            {list.map((row) => (
                                <div key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                                    <div className={cn('min-w-0 flex-1 basis-64', !row.is_active && 'opacity-60')}>
                                        {renderRow(row)}
                                        {row.in_library ? <p className="mt-1 text-xs text-muted-foreground">From the project library. A new version of the ZIP replaces changes made here.</p> : null}
                                        {row.used_by.length ? <p className="mt-1 text-xs text-muted-foreground">Used by {usedText(row.used_by)}</p> : null}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <Switch
                                            className="mr-2"
                                            aria-label={`Offer ${nameOf(row)} in the builder`}
                                            checked={!!row.is_active}
                                            disabled={switchRow.isPending}
                                            onCheckedChange={(on: boolean) => switchRow.mutate({ id: row.id, on })}
                                        />
                                        <Button variant="ghost" size="icon" aria-label={`Edit ${nameOf(row)}`} onClick={() => setEditing(row)}>
                                            <PenSquare className="h-4 w-4" />
                                        </Button>
                                        {!row.in_library && (!canDelete || canDelete(row)) ? (
                                            <Button variant="ghost" size="icon" aria-label={`Delete ${nameOf(row)}`} onClick={() => setDeleting(row)}>
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        ) : null}
                                    </div>
                                </div>
                            ))}
                        </Card>
                    </section>
                ))
            )}

            {editing ? renderForm(editing === 'new' ? null : editing, close) : null}

            <DeleteDialog
                open={!!deleting}
                onOpenChange={(o) => !o && setDeleting(null)}
                title={`Delete ${noun}?`}
                description={deleting ? (deleting.used_by.length
                    ? `"${nameOf(deleting)}" is used by ${usedText(deleting.used_by)}. Change ${deleting.used_by.length === 1 ? 'that theme' : 'those themes'} first.`
                    : `"${nameOf(deleting)}" will be removed from the library.`) : undefined}
                confirmDisabled={!!deleting?.used_by.length}
                isDeleting={deleteRow.isPending}
                onConfirm={() => deleting && deleteRow.mutate(deleting.id)}
            />
        </>
    );
}

/** The add / edit popup: title, fields, the server's message, Cancel + Save. */
export function FormDialog({ title, description, wide, error, saving, onClose, onSubmit, children }: {
    title: string;
    description?: string;
    wide?: boolean;
    error: string | null;
    saving: boolean;
    onClose: () => void;
    onSubmit: () => void;
    children: ReactNode;
}) {
    return (
        <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
            <DialogContent className={cn('max-h-[90dvh] overflow-y-auto', wide ? 'max-w-3xl' : 'max-w-lg')}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description ?? ''}</DialogDescription>
                </DialogHeader>
                <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!saving) onSubmit(); }}>
                    {children}
                    {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
                        <Button type="submit" disabled={saving}>
                            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}{saving ? 'Saving…' : 'Save'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function FilePick({ label, hint, accept, file, current, onPick }: {
    label: string;
    hint?: string;
    accept: string;
    file: File | null;
    /** Name of the file already stored. */
    current?: string;
    onPick: (file: File | null) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    return (
        <div className="space-y-1.5">
            <p className="text-xs font-semibold">{label}</p>
            <input
                ref={input}
                type="file"
                aria-label={label}
                accept={accept}
                className="hidden"
                onChange={(e) => { onPick(e.target.files?.[0] ?? null); e.target.value = ''; }}
            />
            <button
                type="button"
                onClick={() => input.current?.click()}
                className="flex h-10 w-full min-w-0 items-center gap-2 rounded-md border border-dashed border-border px-3 text-left text-sm hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <Upload className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className={cn('min-w-0 truncate', !file && 'text-muted-foreground')}>
                    {file ? file.name : current ? `${current} (choose a file to replace it)` : 'Choose a file'}
                </span>
            </button>
            {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        </div>
    );
}
