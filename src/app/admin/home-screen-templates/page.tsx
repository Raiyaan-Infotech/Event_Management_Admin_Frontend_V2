'use client';

/**
 * Mobile App → Home Screen Themes (designs 00_1 table / 00_2 grid, 2026-12-11).
 * Count cards, filters (category, status, search), table or grid, ⋮ action menu.
 */

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    Plus, RotateCcw, Search, Layers, CheckCircle2, PauseCircle, Star, CalendarDays, List, LayoutGrid, Eye, Smartphone, PanelsTopLeft,
} from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { TablePagination } from '@/components/common/table-pagination';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useEventCategories } from '@/hooks/use-menu-management';
import {
    useHomeScreenTemplates,
    useHomeScreenTemplateStats,
    type HomeScreenTemplate,
} from '@/hooks/use-home-screen-templates';
import {
    DefaultPill, StatusPill, ThemeActionsMenu, ThemeCodeChip, ThemeDeletePopup, ThemePhone, ThemeTypePill, themeCategory,
    formatDateTime, isActiveTheme, isDefaultTheme, themeRoutes,
} from './_components/theme-ui';

type View = 'table' | 'grid';

// useSearchParams needs a Suspense boundary or the route fails to prerender.
export default function HomeScreenThemesPage() {
    return <Suspense fallback={null}><Themes /></Suspense>;
}

function Themes() {
    const router = useRouter();
    // ?view=grid: back from App Studio to the grid.
    const [view, setView] = useState<View>(useSearchParams().get('view') === 'grid' ? 'grid' : 'table');
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [categoryId, setCategoryId] = useState('all');
    const [status, setStatus] = useState('all');
    const [screenType, setScreenType] = useState('all');
    const [deleting, setDeleting] = useState<HomeScreenTemplate | null>(null);

    const { data, isLoading } = useHomeScreenTemplates({
        page,
        limit,
        search: search || undefined,
        event_category_id: categoryId === 'all' ? undefined : Number(categoryId),
        status: status === 'all' ? undefined : status,
        screen_type: screenType === 'all' ? undefined : screenType,
        sort_by: 'sort_order',
        sort_order: 'ASC',
    });
    const { data: stats } = useHomeScreenTemplateStats();
    const { data: eventCategories } = useEventCategories({ limit: 200, is_active: 1 });

    const rows = data?.data ?? [];
    const pagination = data?.pagination;
    const offset = ((pagination?.page ?? page) - 1) * (pagination?.limit ?? limit);

    const reset = () => {
        setSearchInput('');
        setSearch('');
        setCategoryId('all');
        setStatus('all');
        setScreenType('all');
        setPage(1);
    };

    const statCards = [
        { key: 'total', label: 'Total Themes', value: stats?.total ?? 0, icon: Layers, tone: 'bg-primary/10 text-primary' },
        { key: 'active', label: 'Active Themes', value: stats?.active ?? 0, icon: CheckCircle2, tone: 'bg-emerald-500/10 text-emerald-600' },
        { key: 'inactive', label: 'Inactive Themes', value: stats?.inactive ?? 0, icon: PauseCircle, tone: 'bg-orange-500/10 text-orange-500' },
        { key: 'default', label: 'Default Themes', value: stats?.default ?? 0, icon: Star, tone: 'bg-amber-400/15 text-amber-500' },
        { key: 'assigned', label: 'Assigned to Events', value: stats?.assigned_events ?? 0, icon: CalendarDays, tone: 'bg-primary/10 text-primary' },
    ];

    return (
        <>
            <PageHeader
                title="Home Screen Themes"
                description="Manage mobile app home screen themes for different event categories. Upload theme screenshots and map them with a Theme ID."
                action={
                    <Button type="button" variant="outline" onClick={() => router.push('/admin/app-studio')}>
                        <PanelsTopLeft className="mr-2 h-4 w-4" />
                        App Studio
                    </Button>
                }
            />

            <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {statCards.map((c) => (
                    <Card key={c.key} className="flex min-w-0 items-center gap-3 p-4">
                        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full', c.tone)}>
                            <c.icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                            <p className="break-words text-xs text-muted-foreground">{c.label}</p>
                            <p className="mt-0.5 text-2xl font-bold leading-none">{c.value}</p>
                        </div>
                    </Card>
                ))}
            </div>

            <Card className="mb-4 p-4">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[180px] flex-1 sm:flex-none">
                        <p className="mb-1.5 text-xs font-semibold">Event Category</p>
                        <Select value={categoryId} onValueChange={(v) => { setCategoryId(v); setPage(1); }}>
                            <SelectTrigger className="w-full sm:w-[200px]"><SelectValue placeholder="All Categories" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Categories</SelectItem>
                                {(eventCategories?.data ?? []).map((c) => (
                                    <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="min-w-[150px] flex-1 sm:flex-none">
                        <p className="mb-1.5 text-xs font-semibold">Status</p>
                        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
                            <SelectTrigger className="w-full sm:w-[170px]"><SelectValue placeholder="All Status" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="min-w-[150px] flex-1 sm:flex-none">
                        <p className="mb-1.5 text-xs font-semibold">Theme Type</p>
                        <Select value={screenType} onValueChange={(v) => { setScreenType(v); setPage(1); }}>
                            <SelectTrigger className="w-full sm:w-[170px]"><SelectValue placeholder="All Types" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Types</SelectItem>
                                <SelectItem value="single">Single Day</SelectItem>
                                <SelectItem value="multi">Multi Day</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <form
                        className="relative min-w-[220px] flex-1"
                        onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); setPage(1); }}
                    >
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={searchInput}
                            onChange={(e) => {
                                setSearchInput(e.target.value);
                                if (!e.target.value) { setSearch(''); setPage(1); }
                            }}
                            onBlur={() => { if (searchInput.trim() !== search) { setSearch(searchInput.trim()); setPage(1); } }}
                            placeholder="Search by Theme ID, Theme Name..."
                            className="pl-9"
                        />
                    </form>
                    <Button type="button" variant="outline" onClick={reset}>
                        <RotateCcw className="mr-2 h-4 w-4" />
                        Reset
                    </Button>
                    <div className="flex rounded-md border border-border p-0.5" role="group" aria-label="View">
                        {([['table', List], ['grid', LayoutGrid]] as const).map(([v, Icon]) => (
                            <button
                                key={v}
                                type="button"
                                onClick={() => setView(v)}
                                aria-pressed={view === v}
                                aria-label={v === 'table' ? 'Table view' : 'Grid view'}
                                className={cn('flex h-8 w-9 items-center justify-center rounded', view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}
                            >
                                <Icon className="h-4 w-4" />
                            </button>
                        ))}
                    </div>
                    <Button type="button" onClick={() => router.push(themeRoutes.create)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Theme
                    </Button>
                </div>
            </Card>

            {view === 'table' ? (
                <Card className="overflow-x-auto p-0">
                    <table className="w-full min-w-[1050px] text-sm">
                        <thead className="bg-muted/50 text-left text-xs font-semibold text-foreground">
                            <tr>
                                <th className="px-4 py-3">#</th>
                                <th className="px-3 py-3">Theme Screenshot</th>
                                <th className="px-3 py-3">Theme ID</th>
                                <th className="px-3 py-3">Theme Name</th>
                                <th className="px-3 py-3">Theme Type</th>
                                <th className="px-3 py-3">Event Category</th>
                                <th className="px-3 py-3">Status</th>
                                <th className="px-3 py-3 text-center">Default</th>
                                <th className="px-3 py-3 text-center">Assigned Events</th>
                                <th className="px-3 py-3">Created On</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                Array.from({ length: 4 }).map((_, i) => (
                                    <tr key={i} className="border-t border-border">
                                        <td colSpan={11} className="px-4 py-3"><Skeleton className="h-14 w-full" /></td>
                                    </tr>
                                ))
                            ) : rows.length === 0 ? (
                                <tr className="border-t border-border">
                                    <td colSpan={11} className="px-4 py-10 text-center text-sm text-muted-foreground">
                                        No themes found. Create one to get started.
                                    </td>
                                </tr>
                            ) : (
                                rows.map((t, i) => (
                                    <tr key={t.id} className="border-t border-border hover:bg-muted/30">
                                        <td className="px-4 py-3 text-muted-foreground">{offset + i + 1}</td>
                                        <td className="px-3 py-2">
                                            <span className="flex h-14 w-20 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/30">
                                                {t.image_url ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={t.image_url} alt="" className="h-full w-full object-cover object-top" />
                                                ) : <Smartphone className="h-5 w-5 text-muted-foreground" aria-label="No picture yet" />}
                                            </span>
                                        </td>
                                        <td className="px-3 py-3"><ThemeCodeChip code={t.theme_code} /></td>
                                        <td className="max-w-[240px] px-3 py-3">
                                            <p className="break-words font-semibold line-clamp-2" title={t.name}>{t.name}</p>
                                        </td>
                                        <td className="px-3 py-3"><ThemeTypePill theme={t} /></td>
                                        <td className="px-3 py-3">{themeCategory(t)}</td>
                                        <td className="px-3 py-3"><StatusPill active={isActiveTheme(t)} pending={Number(t.is_active) === 2} /></td>
                                        <td className="px-3 py-3 text-center">
                                            <Star className={cn('mx-auto h-5 w-5', isDefaultTheme(t) ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/50')} aria-label={isDefaultTheme(t) ? 'Default' : 'Not default'} />
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                            <span className="inline-flex min-w-9 justify-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">{t.assigned_events ?? 0}</span>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{formatDateTime(t.created_at)}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center justify-end gap-2">
                                                <Button type="button" variant="outline" size="sm" className="h-8" onClick={() => router.push(themeRoutes.view(t.id))}>
                                                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                                                    View
                                                </Button>
                                                <ThemeActionsMenu theme={t} onDelete={setDeleting} />
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </Card>
            ) : isLoading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}
                </div>
            ) : rows.length === 0 ? (
                <Card className="p-10 text-center text-sm text-muted-foreground">No themes found. Create one to get started.</Card>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
                    {rows.map((t) => (
                        <Card key={t.id} className="flex min-w-0 gap-4 p-4">
                            <button type="button" onClick={() => router.push(themeRoutes.view(t.id))} aria-label={`View ${t.name}`}>
                                <ThemePhone src={t.image_url} size={104} />
                            </button>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex flex-wrap gap-1.5">
                                        <StatusPill active={isActiveTheme(t)} pending={Number(t.is_active) === 2} />
                                        {isDefaultTheme(t) ? <DefaultPill /> : null}
                                        <ThemeTypePill theme={t} />
                                    </div>
                                    <ThemeActionsMenu theme={t} onDelete={setDeleting} from="grid" className="h-7 w-7 border-0" />
                                </div>
                                <ThemeCodeChip code={t.theme_code} className="mt-3" />
                                <p className="mt-2 break-words font-bold line-clamp-2" title={t.name}>{t.name}</p>
                                <div className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                                    <p className="flex items-center gap-2"><Layers className="h-3.5 w-3.5 shrink-0" />{themeCategory(t)}</p>
                                    <p className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 shrink-0" />Assigned: {t.assigned_events ?? 0} Events</p>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {pagination && pagination.totalItems > 0 ? (
                <div className="mt-4">
                    <TablePagination
                        pagination={{
                            page: pagination.page,
                            limit: pagination.limit,
                            totalItems: pagination.totalItems,
                            totalPages: pagination.totalPages,
                            hasNextPage: pagination.page < pagination.totalPages,
                            hasPrevPage: pagination.page > 1,
                        }}
                        onPageChange={setPage}
                        onLimitChange={(l) => { setLimit(l); setPage(1); }}
                        limitOptions={[8, 10, 20, 50]}
                    />
                </div>
            ) : null}

            <ThemeDeletePopup theme={deleting} onClose={() => setDeleting(null)} />
        </>
    );
}
