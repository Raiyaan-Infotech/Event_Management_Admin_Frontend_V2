'use client';

/**
 * Action menu → View Assigned Events (design 06): events using this theme.
 * Status is the event's derived status: Active = happening now, Upcoming,
 * Completed = date passed (plus Draft / Cancelled).
 */

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
    CalendarDays, CheckCircle2, PauseCircle, CircleCheck, Layers, MapPin, RotateCcw, Search, User, ImageOff,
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
import { useThemeAssignedEvents, type AssignedEvent } from '@/hooks/use-home-screen-templates';
import { ThemeCodeChip, ThemePhone, formatDate, formatDateTime, themeRoutes } from '../../_components/theme-ui';
import { BackToThemes } from '../../_components/theme-page';

const STATUS_TONE: Record<AssignedEvent['derived_status'], string> = {
    live: 'bg-emerald-500/10 text-emerald-600',
    upcoming: 'bg-sky-500/10 text-sky-600',
    past: 'bg-muted text-muted-foreground',
    draft: 'bg-amber-500/10 text-amber-600',
    cancelled: 'bg-destructive/10 text-destructive',
};

const dateRange = (e: AssignedEvent) => {
    const a = formatDate(e.start_date);
    const b = formatDate(e.end_date);
    if (!a && !b) return '—';
    if (!b || a === b) return a || b;
    return `${a} – ${b}`;
};

export default function ThemeAssignedEventsPage() {
    const router = useRouter();
    const { id } = useParams<{ id: string }>();
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [status, setStatus] = useState('all');
    const [organizer, setOrganizer] = useState('all');
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');

    const { data, isLoading } = useThemeAssignedEvents(id, {
        page,
        limit,
        status: status === 'all' ? undefined : status,
        organizer_id: organizer === 'all' ? undefined : organizer,
        search: search || undefined,
    });
    const theme = data?.theme;
    const stats = data?.stats;
    const rows = data?.data ?? [];
    const pagination = data?.pagination;
    const offset = ((pagination?.page ?? 1) - 1) * (pagination?.limit ?? limit);

    const reset = () => { setStatus('all'); setOrganizer('all'); setSearch(''); setSearchInput(''); setPage(1); };

    const cards = [
        { label: 'Assigned Events', value: stats?.assigned ?? 0, icon: CalendarDays, tone: 'bg-primary/10 text-primary' },
        { label: 'Active Events', value: stats?.live ?? 0, icon: CheckCircle2, tone: 'bg-emerald-500/10 text-emerald-600' },
        { label: 'Upcoming Events', value: stats?.upcoming ?? 0, icon: PauseCircle, tone: 'bg-amber-400/15 text-amber-500' },
        { label: 'Completed Events', value: stats?.past ?? 0, icon: CircleCheck, tone: 'bg-muted text-muted-foreground' },
    ];

    return (
        <>
            <PageHeader
                title="Assigned Events"
                description="List of events using the selected home screen theme."
                action={<BackToThemes />}
            />

            <Card className="mb-4 grid grid-cols-1 items-center gap-5 p-4 lg:grid-cols-[auto_minmax(0,1fr)]">
                <div className="flex min-w-0 items-center gap-4 lg:border-r lg:border-border lg:pr-6">
                    <ThemePhone src={theme?.image_url} size={90} />
                    <div className="min-w-0">
                        <ThemeCodeChip code={theme?.theme_code} />
                        <button type="button" onClick={() => router.push(themeRoutes.view(Number(id)))} className="mt-1 block break-words text-left text-lg font-bold hover:underline">
                            {theme?.name ?? '…'}
                        </button>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Layers className="h-3.5 w-3.5" />
                            Event Category: <span className="font-medium text-foreground">{theme?.eventCategory?.name ?? '—'}</span>
                        </p>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {cards.map((c) => (
                        <div key={c.label} className="flex min-w-0 items-center gap-3 rounded-lg border border-border p-3">
                            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', c.tone)}><c.icon className="h-5 w-5" /></span>
                            <div className="min-w-0">
                                <p className="text-xs text-muted-foreground">{c.label}</p>
                                <p className="text-xl font-bold leading-tight">{c.value}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </Card>

            <div className="mb-4 flex flex-wrap items-end gap-3">
                <div className="min-w-[160px]">
                    <p className="mb-1.5 text-xs font-semibold">Event Status</p>
                    <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
                        <SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="live">Active</SelectItem>
                            <SelectItem value="upcoming">Upcoming</SelectItem>
                            <SelectItem value="past">Completed</SelectItem>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="min-w-[160px]">
                    <p className="mb-1.5 text-xs font-semibold">Organizer</p>
                    <Select value={organizer} onValueChange={(v) => { setOrganizer(v); setPage(1); }}>
                        <SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Organizers</SelectItem>
                            {(data?.organizers ?? []).map((o) => (
                                <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <form className="relative min-w-[220px] flex-1" onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); setPage(1); }}>
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={searchInput}
                        onChange={(e) => { setSearchInput(e.target.value); if (!e.target.value) { setSearch(''); setPage(1); } }}
                        onBlur={() => { if (searchInput.trim() !== search) { setSearch(searchInput.trim()); setPage(1); } }}
                        placeholder="Search by Event Name, Organizer..."
                        className="pl-9"
                    />
                </form>
                <Button type="button" variant="outline" onClick={reset}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Reset
                </Button>
            </div>

            <Card className="overflow-x-auto p-0">
                <table className="w-full min-w-[960px] text-sm">
                    <thead className="bg-muted/50 text-left text-xs font-semibold">
                        <tr>
                            <th className="px-4 py-3">#</th>
                            <th className="px-3 py-3">Event Name</th>
                            <th className="px-3 py-3">Organizer</th>
                            <th className="px-3 py-3">Event Date(s)</th>
                            <th className="px-3 py-3">Event Status</th>
                            <th className="px-3 py-3">Location</th>
                            <th className="px-4 py-3">Created On</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            Array.from({ length: 4 }).map((_, i) => (
                                <tr key={i} className="border-t border-border"><td colSpan={7} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
                            ))
                        ) : rows.length === 0 ? (
                            <tr className="border-t border-border">
                                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No events use this theme{status !== 'all' || search || organizer !== 'all' ? ' with these filters' : ' yet'}.</td>
                            </tr>
                        ) : (
                            rows.map((e, i) => (
                                <tr key={e.id} className="border-t border-border">
                                    <td className="px-4 py-3 text-muted-foreground">{offset + i + 1}</td>
                                    <td className="px-3 py-2">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex h-9 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
                                                {e.cover_image ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={e.cover_image} alt="" className="h-full w-full object-cover" />
                                                ) : <ImageOff className="h-3.5 w-3.5 text-muted-foreground" />}
                                            </span>
                                            <span className="min-w-0 break-words font-semibold line-clamp-2">{e.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-3 py-3"><span className="flex items-center gap-2"><User className="h-4 w-4 shrink-0 text-muted-foreground" />{e.client?.name ?? '—'}</span></td>
                                    <td className="whitespace-nowrap px-3 py-3"><span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />{dateRange(e)}</span></td>
                                    <td className="px-3 py-3">
                                        <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_TONE[e.derived_status])}>
                                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                            {e.status_label}
                                        </span>
                                    </td>
                                    <td className="px-3 py-3">
                                        {e.venue_landmark || e.venue_name ? (
                                            <span className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="break-words line-clamp-2">{e.venue_landmark || e.venue_name}</span></span>
                                        ) : '—'}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(e.created_at)}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </Card>

            {pagination && pagination.totalItems > 0 ? (
                <div className="mt-4">
                    <TablePagination
                        pagination={{
                            ...pagination,
                            hasNextPage: pagination.page < pagination.totalPages,
                            hasPrevPage: pagination.page > 1,
                        }}
                        onPageChange={setPage}
                        onLimitChange={(l) => { setLimit(l); setPage(1); }}
                    />
                </div>
            ) : null}
        </>
    );
}
