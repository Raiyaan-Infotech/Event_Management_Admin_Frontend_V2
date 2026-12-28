"use client";

import { useEffect, useMemo, useState } from "react";
import {
    Archive, CalendarDays, Eye, FileText, Mail, MoreVertical, Phone, RefreshCw, Search, ShieldAlert, Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";
import { ContactRow, ContactStatus, contactError, useContactList, useContactStats } from "@/hooks/use-contacts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SortHead } from "@/components/ui/sort-head";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ExportRequest } from "./contact-content";
import { fmtDate, fmtTime, shortDay } from "./format";
import { useContactPage } from "./page-context";
import { CONTACT_STATUS, Empty, LoadError, LoadingLines, NO_EMAIL, PageFooter, sentText, StatusPill } from "./ui";
import { useWords } from "./words";

const NO_FILTERS = { search: "", status: "all", date_from: "", date_to: "" };
type Filters = typeof NO_FILTERS;

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
    return (
        <div className="relative min-w-0 flex-1 basis-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label={placeholder} placeholder={placeholder} value={value} maxLength={100} onChange={(e) => onChange(e.target.value)} className="h-9 bg-muted/30 pl-9" />
        </div>
    );
}

function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
    const text = from && to ? `${shortDay(from)} – ${shortDay(to)}` : from ? `From ${shortDay(from)}` : to ? `Until ${shortDay(to)}` : "Date Range";
    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-full justify-start font-normal sm:w-[230px]", !from && !to && "text-muted-foreground")}><CalendarDays /> <span className="truncate">{text}</span></Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="space-y-3">
                <label className="block text-[13px] font-medium">From<Input type="date" className="mt-1" value={from} max={to || undefined} onChange={(e) => onChange(e.target.value, to)} /></label>
                <label className="block text-[13px] font-medium">To<Input type="date" className="mt-1" value={to} min={from || undefined} onChange={(e) => onChange(from, e.target.value)} /></label>
            </PopoverContent>
        </Popover>
    );
}

function RowMenu({ row }: { row: ContactRow }) {
    const { open, canEdit, canDelete } = useContactPage();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${row.name}`}><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent className="w-52">
                <DropdownMenuItem onClick={() => open({ kind: "details", id: row.id })}><Eye /> View Details</DropdownMenuItem>
                {canEdit ? <>
                    <DropdownMenuItem disabled={!row.email} onClick={() => open({ kind: "reply", contact: row })}><Mail /> Reply via Email</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => open({ kind: "notes", contact: row })}><FileText /> Add Internal Note</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => open({ kind: "status", contact: row })}><RefreshCw /> Update Status</DropdownMenuItem>
                    {row.status !== "spam" ? <DropdownMenuItem onClick={() => open({ kind: "spam", contact: row })}><ShieldAlert /> Mark as Spam</DropdownMenuItem> : null}
                    {row.status !== "archived" ? <DropdownMenuItem onClick={() => open({ kind: "archive", contact: row })}><Archive /> Archive</DropdownMenuItem> : null}
                </> : null}
                {canDelete ? <DropdownMenuItem className="text-destructive" onClick={() => open({ kind: "delete", contact: row })}><Trash2 /> Delete</DropdownMenuItem> : null}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function Sent({ row, subject, text }: { row: ContactRow; subject: string; text?: string }) {
    const [head, body] = sentText(row);
    return (
        <>
            {head ? <p className={cn("font-semibold", subject)}>{head}</p> : null}
            <p className={cn("line-clamp-2 break-words text-muted-foreground", text)}>{body}</p>
        </>
    );
}

export function MessageList({ onExportChange }: { onExportChange: (e: ExportRequest) => void }) {
    const { tz, open } = useContactPage();
    const words = useWords();
    const [filters, setFilters] = useState<Filters>(NO_FILTERS);
    const [page, setPage] = useState(1);
    const [order, setOrder] = useState<"ASC" | "DESC">("DESC");
    const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set());
    const search = useDebounce(filters.search.trim(), 350);

    const query = useMemo(() => ({
        search: search || undefined, status: filters.status, date_from: filters.date_from || undefined, date_to: filters.date_to || undefined,
    }), [search, filters.status, filters.date_from, filters.date_to]);
    const hidden = useContactStats().data?.archived_spam ?? 0;
    const list = useContactList({ ...query, page, limit: 10, sort_order: order });
    const rows = list.data?.data ?? [];
    const info = list.data?.pagination;

    // The Export button is in the page header; tell it what is on the screen.
    useEffect(() => { onExportChange({ kind: "messages", params: ticked.size ? { ids: [...ticked].join(",") } : query }); }, [query, ticked, onExportChange]);
    // The last row of the last page was archived or deleted.
    useEffect(() => { if (info && page > 1 && page > info.totalPages) setPage(Math.max(1, info.totalPages)); }, [info, page]);

    const change = (part: Partial<Filters>) => { setFilters((f) => ({ ...f, ...part })); setPage(1); setTicked(new Set()); };
    const tick = (ids: number[], on: boolean) => setTicked((old) => { const next = new Set(old); ids.forEach((id) => (on ? next.add(id) : next.delete(id))); return next; });
    const filtered = Object.entries(filters).some(([k, v]) => v !== NO_FILTERS[k as keyof Filters]);
    const allTicked = rows.length > 0 && rows.every((r) => ticked.has(r.id));
    const details = (row: ContactRow) => open({ kind: "details", id: row.id });

    return (
        <>
            <div className="mb-4 flex flex-wrap gap-2.5">
                <SearchBox value={filters.search} onChange={(v) => change({ search: v })} placeholder={words.search} />
                <div className="w-full sm:w-44">
                    <Select value={filters.status} onValueChange={(v) => change({ status: v })}>
                        <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Statuses</SelectItem>
                            {(Object.keys(CONTACT_STATUS) as ContactStatus[]).map((s) => <SelectItem key={s} value={s}>{CONTACT_STATUS[s].label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <DateRange from={filters.date_from} to={filters.date_to} onChange={(date_from, date_to) => change({ date_from, date_to })} />
                <Button variant="outline" disabled={!filtered} onClick={() => change(NO_FILTERS)}><RefreshCw /> Reset</Button>
            </div>

            {ticked.size ? <p role="status" className="mb-3 text-[13px] text-muted-foreground">{ticked.size} selected. Export downloads only these. <button type="button" className="font-semibold text-primary underline-offset-2 hover:underline" onClick={() => setTicked(new Set())}>Clear</button></p> : null}

            {list.isError ? <LoadError message={contactError(list.error)} onRetry={() => list.refetch()} />
                : !list.data ? <LoadingLines rows={6} />
                    : !rows.length ? (filtered
                        ? <Empty title={words.noMatch} action={<Button variant="outline" size="sm" onClick={() => change(NO_FILTERS)}>Reset filters</Button>} />
                        : hidden ? <Empty
                            title={words.noneOpen} hint={words.hidden(hidden)}
                            action={<div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => change({ status: "archived" })}>Show archived</Button><Button variant="outline" size="sm" onClick={() => change({ status: "spam" })}>Show spam</Button></div>}
                        /> : <Empty title={words.none} hint={words.noneHint} />)
                        : (
                            <div aria-busy={list.isPlaceholderData} className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
                                {/* Phone and small tablet: cards, so nothing scrolls sideways. */}
                                <ul className="space-y-3 xl:hidden">
                                    {rows.map((r) => (
                                        <li key={r.id} className="rounded-lg border border-border p-3 text-[13px]">
                                            <div className="flex items-start gap-3">
                                                <Checkbox className="mt-1" checked={ticked.has(r.id)} onCheckedChange={(on) => tick([r.id], on)} aria-label={`Select ${r.name}`} />
                                                <button type="button" onClick={() => details(r)} className="min-w-0 flex-1 text-left">
                                                    <span className="block font-semibold">#{r.code}</span>
                                                    <span className="block break-words">{r.name}</span>
                                                </button>
                                                <StatusPill status={r.status} />
                                                <RowMenu row={r} />
                                            </div>
                                            <div className="mt-2 space-y-1.5 pl-[30px]">
                                                <Sent row={r} subject="break-words" />
                                                <p className="flex items-center gap-2 text-muted-foreground"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="min-w-0 break-all">{r.email ?? NO_EMAIL}</span></p>
                                                {r.phone ? <p className="flex items-center gap-2 text-muted-foreground"><Phone className="h-3.5 w-3.5" aria-hidden />{r.phone}</p> : null}
                                                <p className="text-xs text-muted-foreground">Received {fmtDate(r.created_at, tz)}, {fmtTime(r.created_at, tz)}</p>
                                                {r.next_follow_up_at ? <p className="text-xs text-muted-foreground">Follow-up {fmtDate(r.next_follow_up_at, tz)}, {fmtTime(r.next_follow_up_at, tz)}</p> : null}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                                <div className="hidden overflow-x-auto rounded-lg border border-border xl:block">
                                    <Table className="min-w-[940px] table-fixed [&_td]:px-2.5 [&_th]:px-2.5">
                                        <TableHeader>
                                            <TableRow className="bg-muted/40">
                                                <TableHead className="w-[42px]"><Checkbox checked={allTicked} onCheckedChange={(on) => tick(rows.map((r) => r.id), on)} aria-label="Select all on this page" /></TableHead>
                                                <TableHead className="w-[140px] whitespace-normal">{words.thing} ID / Full Name</TableHead>
                                                <TableHead className="w-[196px]">Email / Phone</TableHead>
                                                <TableHead>{words.column}</TableHead>
                                                <SortHead className="w-[116px] [&_button]:font-semibold [&_button]:uppercase [&_button]:tracking-wider" field="created_at" sort_by="created_at" sort_order={order} onSort={() => { setOrder(order === "ASC" ? "DESC" : "ASC"); setPage(1); }}>Received On</SortHead>
                                                <TableHead className="w-[138px]">Status</TableHead>
                                                <TableHead className="w-[118px]">Follow-up</TableHead>
                                                <TableHead className="w-[72px] text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {rows.map((r) => (
                                                <TableRow key={r.id} className="text-[13px]">
                                                    <TableCell><Checkbox checked={ticked.has(r.id)} onCheckedChange={(on) => tick([r.id], on)} aria-label={`Select ${r.name}`} /></TableCell>
                                                    <TableCell className="break-words">
                                                        <button type="button" onClick={() => details(r)} className="w-full text-left underline-offset-2 hover:underline">
                                                            <span className="block font-semibold">#{r.code}</span><span className="block break-words">{r.name}</span>
                                                        </button>
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate" title={r.email ?? undefined}>{r.email ?? NO_EMAIL}</span></p>
                                                        {r.phone ? <p className="mt-1 flex items-center gap-2 whitespace-nowrap"><Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />{r.phone}</p> : null}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Sent row={r} subject="truncate" text="text-xs" />
                                                    </TableCell>
                                                    <TableCell className="whitespace-nowrap">{fmtDate(r.created_at, tz)}<br />{fmtTime(r.created_at, tz)}</TableCell>
                                                    <TableCell><StatusPill status={r.status} /></TableCell>
                                                    <TableCell className="whitespace-nowrap">{r.next_follow_up_at
                                                        ? <span className="flex items-start gap-2"><CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden /><span>{fmtDate(r.next_follow_up_at, tz)}<br />{fmtTime(r.next_follow_up_at, tz)}</span></span> : "—"}</TableCell>
                                                    <TableCell className="text-right"><RowMenu row={r} /></TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                                {info ? <PageFooter info={info} noun={words.plural} onPage={setPage} /> : null}
                            </div>
                        )}
        </>
    );
}
