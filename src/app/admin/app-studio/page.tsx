'use client';

/**
 * Admin → App Studio (2026-12-18): the list of mobile app themes built in the App
 * Studio builder. Create a theme (name + event category, any occasion), open it in
 * the builder, delete it. The design is saved in the database; the mobile app reads
 * the published version later.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, Smartphone, Trash2, PenSquare, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { TablePagination } from '@/components/common/table-pagination';
import { DeleteDialog } from '@/components/common/delete-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useEventCategories } from '@/hooks/use-menu-management';
import {
    useAppStudioThemes, useCreateAppStudioTheme, useDeleteAppStudioTheme, type AppStudioTheme,
} from '@/hooks/use-app-studio';
import { StudioNav } from './_components/studio-nav';

const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export default function AppStudioPage() {
    const router = useRouter();
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(12);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [categoryId, setCategoryId] = useState('all');
    const [creating, setCreating] = useState(false);
    const [newName, setNewName] = useState('');
    const [newCategory, setNewCategory] = useState('');
    const [deleting, setDeleting] = useState<AppStudioTheme | null>(null);

    const { data, isLoading } = useAppStudioThemes({
        page,
        limit,
        search: search || undefined,
        event_category_id: categoryId === 'all' ? undefined : Number(categoryId),
    });
    const { data: eventCategories } = useEventCategories({ limit: 200, is_active: 1 });
    const categories = eventCategories?.data ?? [];
    const createTheme = useCreateAppStudioTheme();
    const deleteTheme = useDeleteAppStudioTheme();

    const rows = data?.data ?? [];
    const pagination = data?.pagination;

    const openCreate = () => {
        setNewName('');
        setNewCategory('');
        setCreating(true);
    };

    const submitCreate = async () => {
        const name = newName.trim();
        if (!name) return;
        const theme = await createTheme.mutateAsync({ name, event_category_id: newCategory ? Number(newCategory) : null });
        setCreating(false);
        router.push(`/admin/app-studio/${theme.id}`);
    };

    return (
        <>
            <StudioNav current="themes" />
            <PageHeader
                title="App Studio"
                description="Build the mobile app's screens for any occasion: drag components onto a phone, link them to event data and publish. Saved in the database; the app reads the published version."
                action={
                    <Button onClick={openCreate}>
                        <Plus className="mr-1.5 h-4 w-4" /> Create theme
                    </Button>
                }
            />

            <Card className="mb-4 p-4">
                <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); setPage(1); }}
                >
                    <div className="min-w-[200px] flex-1">
                        <Label htmlFor="studio-search" className="mb-1.5 block text-xs font-semibold">Search</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input id="studio-search" className="pl-9" placeholder="Theme name" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
                        </div>
                    </div>
                    <div className="min-w-[180px]">
                        <p className="mb-1.5 text-xs font-semibold">Event Category</p>
                        <Select value={categoryId} onValueChange={(v) => { setCategoryId(v); setPage(1); }}>
                            <SelectTrigger className="w-[200px]"><SelectValue placeholder="All Categories" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Categories</SelectItem>
                                {categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <Button type="submit" variant="outline">Search</Button>
                </form>
            </Card>

            {isLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
                </div>
            ) : rows.length === 0 ? (
                <Card className="flex flex-col items-center gap-3 p-10 text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Smartphone className="h-7 w-7" />
                    </span>
                    <p className="text-base font-semibold">{search || categoryId !== 'all' ? 'No themes match' : 'No App Studio themes yet'}</p>
                    <p className="max-w-md text-sm text-muted-foreground">
                        Create a theme, then build its screens in the App Studio builder.
                    </p>
                    <Button onClick={openCreate}><Plus className="mr-1.5 h-4 w-4" /> Create theme</Button>
                </Card>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {rows.map((t) => (
                        <Card key={t.id} className="flex flex-col gap-3 p-4">
                            <div className="flex items-start gap-3">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Smartphone className="h-5 w-5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-base font-semibold">{t.name}</p>
                                    <p className="text-xs text-muted-foreground">Theme #{t.id}</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-xs">
                                <span className="rounded-full bg-muted px-2.5 py-1">{t.eventCategory?.name ?? 'No category'}</span>
                                {t.version > 0 ? (
                                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-emerald-700">Published · v{t.version}</span>
                                ) : (
                                    <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-amber-700">Draft</span>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground">Last saved {formatDate(t.updated_at)}</p>
                            <div className="mt-auto flex gap-2">
                                <Button className="flex-1" onClick={() => router.push(`/admin/app-studio/${t.id}`)}>
                                    <PenSquare className="mr-1.5 h-4 w-4" /> Open builder
                                </Button>
                                <Button variant="outline" size="icon" aria-label={`Delete ${t.name}`} onClick={() => setDeleting(t)}>
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {pagination && pagination.totalItems > limit && (
                <div className="mt-4">
                    <TablePagination
                        pagination={pagination}
                        limitOptions={[12, 24, 48]}
                        onPageChange={setPage}
                        onLimitChange={(l: number) => { setLimit(l); setPage(1); }}
                    />
                </div>
            )}

            <Dialog open={creating} onOpenChange={(o) => !createTheme.isPending && setCreating(o)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Create theme</DialogTitle>
                        <DialogDescription>Give it a name and an event category. You build the screens next.</DialogDescription>
                    </DialogHeader>
                    <form
                        className="space-y-4"
                        onSubmit={(e) => { e.preventDefault(); void submitCreate(); }}
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="studio-new-name">Theme name</Label>
                            <Input id="studio-new-name" autoFocus maxLength={120} placeholder="e.g. Corporate Christmas Party" value={newName} onChange={(e) => setNewName(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Event category</Label>
                            <Select value={newCategory} onValueChange={setNewCategory}>
                                <SelectTrigger><SelectValue placeholder="Choose a category" /></SelectTrigger>
                                <SelectContent>
                                    {categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" disabled={createTheme.isPending} onClick={() => setCreating(false)}>Cancel</Button>
                            <Button type="submit" disabled={!newName.trim() || createTheme.isPending}>
                                {createTheme.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                                {createTheme.isPending ? 'Creating…' : 'Create and open builder'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <DeleteDialog
                open={!!deleting}
                onOpenChange={(o) => !o && setDeleting(null)}
                title="Delete theme?"
                description={deleting ? `"${deleting.name}" and its screens will be deleted.` : undefined}
                isDeleting={deleteTheme.isPending}
                onConfirm={async () => {
                    if (!deleting) return;
                    await deleteTheme.mutateAsync(deleting.id);
                    setDeleting(null);
                }}
            />
        </>
    );
}
