'use client';

/**
 * Admin → App Studio (2026-12-18): the list of mobile app themes built in the App
 * Studio builder: open one to edit it, or delete it. Themes are created in Home Screen
 * Themes from a theme JSON, never here (Jamal, 2026-12-23). The design is saved in the
 * database; the mobile app reads the published version later.
 */

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Smartphone, Trash2, PenSquare } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { TablePagination } from '@/components/common/table-pagination';
import { DeleteDialog } from '@/components/common/delete-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useEventCategories } from '@/hooks/use-menu-management';
import {
    useAppStudioThemes, useDeleteAppStudioTheme, type AppStudioTheme,
} from '@/hooks/use-app-studio';
import { StudioNav } from './_components/studio-nav';

const CREATE_THEME = '/admin/home-screen-templates/create';

const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export default function AppStudioPage() {
    const router = useRouter();
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(12);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [categoryId, setCategoryId] = useState('all');
    const [deleting, setDeleting] = useState<AppStudioTheme | null>(null);

    const { data, isLoading } = useAppStudioThemes({
        page,
        limit,
        search: search || undefined,
        event_category_id: categoryId === 'all' ? undefined : Number(categoryId),
    });
    const { data: eventCategories } = useEventCategories({ limit: 200, is_active: 1 });
    const categories = eventCategories?.data ?? [];
    const deleteTheme = useDeleteAppStudioTheme();

    const rows = data?.data ?? [];
    const pagination = data?.pagination;

    return (
        <>
            <StudioNav current="themes" />
            <PageHeader
                title="App Studio"
                description="Edit the designs of your themes: colours, text, sizes, order and components. New themes are created from a theme JSON."
                action={
                    <Button asChild>
                        <Link href={CREATE_THEME}><Plus className="mr-1.5 h-4 w-4" /> Create Theme from JSON</Link>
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
                        Create a theme from its JSON in Home Screen Themes. It then shows here, ready to edit.
                    </p>
                    <Button asChild><Link href={CREATE_THEME}><Plus className="mr-1.5 h-4 w-4" /> Create Theme from JSON</Link></Button>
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
