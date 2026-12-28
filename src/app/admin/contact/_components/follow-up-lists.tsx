"use client";

import { ReactNode, useEffect, useMemo, useState } from "react";
import { AlarmClock, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";
import { contactError, FollowUp, Late, PageInfo, useClosedFollowUps, useOverdueFollowUps } from "@/hooks/use-contacts";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ExportRequest } from "./contact-content";
import { FollowUpMenu } from "./follow-up-menu";
import { dayOf, fmtDateTime, lateText } from "./format";
import { SearchBox } from "./message-list";
import { useContactPage } from "./page-context";
import { CalendarText, ChannelText, Empty, FollowUpPill, LoadError, LoadingLines, PageFooter } from "./ui";
import { useWords } from "./words";

type ListRow = FollowUp & { overdue_by?: Late };

export function ChannelSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    return (
        <div className="w-full sm:w-44">
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger aria-label="Channel"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All Channels</SelectItem><SelectItem value="email">Email</SelectItem><SelectItem value="phone">Phone</SelectItem></SelectContent>
            </Select>
        </div>
    );
}

function FollowUpTable({ rows, late, result, info, onPage, empty }: {
    rows?: ListRow[]; late?: boolean; result: { isError: boolean; error: unknown; refetch: () => void; isPlaceholderData: boolean }; info?: PageInfo; onPage: (p: number) => void; empty: ReactNode;
}) {
    const { tz, open } = useContactPage();
    const words = useWords();
    if (result.isError) return <LoadError message={contactError(result.error)} onRetry={result.refetch} />;
    if (!rows) return <LoadingLines rows={5} />;
    if (!rows.length) return <>{empty}</>;
    const last = (f: ListRow) => (late ? <span className="font-medium text-red-600 dark:text-red-400">{lateText(f.overdue_by!)}</span> : f.outcome ?? f.cancel_reason ?? "—");
    return (
        <div aria-busy={result.isPlaceholderData} className={cn(result.isPlaceholderData && "opacity-60")}>
            <ul className="space-y-3 xl:hidden">
                {rows.map((f) => (
                    <li key={f.id} className="rounded-lg border border-border p-3 text-[13px]">
                        <div className="flex items-center gap-2">
                            <button type="button" className="mr-auto font-semibold text-primary" onClick={() => open({ kind: "fu-details", id: f.id })}>#{f.code}</button>
                            <FollowUpPill status={f.status} /><FollowUpMenu followUp={f} outline />
                        </div>
                        <p className="mt-1 break-words font-semibold">{f.contact.name}</p>
                        <p className="break-words text-muted-foreground">{f.title}</p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1"><CalendarText>{fmtDateTime(f.scheduled_at, tz)}</CalendarText><ChannelText channel={f.channel} /><span>{late ? "Overdue by " : null}{last(f)}</span></div>
                    </li>
                ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-lg border border-border xl:block">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/40">
                            {["Follow-up ID", words.thing, "Follow-up Title", "Scheduled Date & Time", "Channel", late ? "Overdue By" : "Outcome / Reason", "Status"].map((h) => <TableHead key={h}>{h}</TableHead>)}
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((f) => (
                            <TableRow key={f.id} className="text-[13px]">
                                <TableCell><button type="button" className="font-semibold text-primary underline-offset-2 hover:underline" onClick={() => open({ kind: "fu-details", id: f.id })}>#{f.code}</button></TableCell>
                                <TableCell className="max-w-[180px] break-words">{f.contact.name}</TableCell>
                                <TableCell className="max-w-[260px] break-words">{f.title}</TableCell>
                                <TableCell className="whitespace-nowrap"><CalendarText>{fmtDateTime(f.scheduled_at, tz)}</CalendarText></TableCell>
                                <TableCell><ChannelText channel={f.channel} /></TableCell>
                                <TableCell>{last(f)}</TableCell>
                                <TableCell><FollowUpPill status={f.status} /></TableCell>
                                <TableCell className="text-right"><FollowUpMenu followUp={f} outline /></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
            {info ? <PageFooter info={info} noun="entries" onPage={onPage} words /> : null}
        </div>
    );
}

function useListFilters() {
    const [text, setText] = useState("");
    const [channel, setChannel] = useState("all");
    const [page, setPage] = useState(1);
    const search = useDebounce(text.trim(), 350);
    return {
        text, channel, page, setPage, search,
        setText: (v: string) => { setText(v); setPage(1); },
        setChannel: (v: string) => { setChannel(v); setPage(1); },
        reset: () => { setText(""); setChannel("all"); setPage(1); },
    };
}

/** After a completed or cancelled row the last page can be empty: step back. */
const useLastPage = (info: PageInfo | undefined, page: number, setPage: (p: number) => void) => {
    useEffect(() => { if (info && page > 1 && page > info.totalPages) setPage(Math.max(1, info.totalPages)); }, [info, page, setPage]);
};

export function OverdueList({ onExportChange }: { onExportChange: (e: ExportRequest) => void }) {
    const { tz } = useContactPage();
    const words = useWords();
    const f = useListFilters();
    const today = dayOf(new Date(), tz);
    const [day, setDay] = useState(today);
    const query = useMemo(() => ({ search: f.search || undefined, channel: f.channel, date: day || undefined }), [f.search, f.channel, day]);
    const result = useOverdueFollowUps({ ...query, page: f.page, limit: 10 });
    const summary = result.data?.data.summary;
    useLastPage(result.data?.pagination, f.page, f.setPage);
    useEffect(() => { onExportChange({ kind: "follow-ups", params: { ...query, list: "overdue" } }); }, [query, onExportChange]);
    const filtered = Boolean(f.text) || f.channel !== "all" || day !== today;
    const reset = () => { f.reset(); setDay(today); };
    return (
        <>
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <h3 className="mr-auto text-base font-bold">Overdue Follow-ups</h3>
                {summary?.count ? <>
                    <span className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-[13px] font-bold text-red-700 dark:text-red-300"><AlarmClock className="h-4 w-4" aria-hidden /> {summary.count} overdue</span>
                    {summary.oldest ? <span className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-[13px]"><CalendarDays className="h-4 w-4" aria-hidden /> Oldest <b>{lateText(summary.oldest)}</b></span> : null}
                </> : null}
            </div>
            <div className="mb-4 flex flex-wrap gap-2.5">
                <SearchBox value={f.text} onChange={f.setText} placeholder={words.followUpSearch} />
                <ChannelSelect value={f.channel} onChange={f.setChannel} />
                <div className="w-full sm:w-44" title="Planned on or before this day"><DatePicker value={day} maxDate={new Date()} onChange={(v) => { setDay(v || today); f.setPage(1); }} /></div>
                <Button variant="outline" disabled={!filtered} onClick={reset}>Reset</Button>
            </div>
            <FollowUpTable late rows={result.data?.data.rows} result={result} info={result.data?.pagination} onPage={f.setPage}
                empty={filtered ? <Empty title="No overdue follow-ups match these filters" action={<Button variant="outline" size="sm" onClick={reset}>Reset filters</Button>} /> : <Empty title="No overdue follow-ups" hint="A follow-up appears here when its time has passed and it is not completed." />} />
        </>
    );
}

export function ClosedList({ onExportChange }: { onExportChange: (e: ExportRequest) => void }) {
    const words = useWords();
    const f = useListFilters();
    const query = useMemo(() => ({ search: f.search || undefined, channel: f.channel }), [f.search, f.channel]);
    const result = useClosedFollowUps({ ...query, page: f.page, limit: 10 });
    useLastPage(result.data?.pagination, f.page, f.setPage);
    useEffect(() => { onExportChange({ kind: "follow-ups", params: { ...query, list: "history" } }); }, [query, onExportChange]);
    const filtered = Boolean(f.text) || f.channel !== "all";
    return (
        <>
            <h3 className="mb-4 text-base font-bold">History</h3>
            <div className="mb-4 flex flex-wrap gap-2.5">
                <SearchBox value={f.text} onChange={f.setText} placeholder={words.followUpSearch} />
                <ChannelSelect value={f.channel} onChange={f.setChannel} />
                <Button variant="outline" disabled={!filtered} onClick={f.reset}>Reset</Button>
            </div>
            <FollowUpTable rows={result.data?.data} result={result} info={result.data?.pagination} onPage={f.setPage}
                empty={filtered ? <Empty title="No follow-ups match these filters" action={<Button variant="outline" size="sm" onClick={f.reset}>Reset filters</Button>} /> : <Empty title="No history yet" hint="Completed and cancelled follow-ups appear here." />} />
        </>
    );
}
