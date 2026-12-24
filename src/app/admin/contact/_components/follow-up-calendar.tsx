"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Eye, FileText, Mail, Phone, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";
import { contactError, FollowUp, FollowUpStatus, useFollowUpCalendar } from "@/hooks/use-contacts";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ExportRequest } from "./contact-content";
import { ChannelSelect } from "./follow-up-lists";
import { FollowUpMenu } from "./follow-up-menu";
import { addDays, addMonths, dayOf, dayText, fmtTime, hourOf, monthStart, shortDay, weekStart, zoneName } from "./format";
import { SearchBox } from "./message-list";
import { useContactPage } from "./page-context";
import { ChannelText, CHANNEL_LABEL, Empty, FOLLOW_UP_STATUS, FollowUpPill, LoadError, Segments } from "./ui";

type Mode = "month" | "week" | "day";
const STATUSES = Object.keys(FOLLOW_UP_STATUS) as FollowUpStatus[];
const LEGEND: FollowUpStatus[] = ["scheduled", "completed", "overdue", "cancelled"];
const hourText = (h: number) => `${h % 12 || 12}${h < 12 ? " AM" : " PM"}`;
const PER_CELL = 2;
/** Width of the hour names in the week view; they stay put while the days scroll. */
const HOUR_COL = 58;

function daysShown(mode: Mode, day: string) {
    if (mode === "day") return [day];
    if (mode === "week") return Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));
    const first = weekStart(monthStart(day));
    const end = addDays(addMonths(day, 1), -1);
    const days: string[] = [];
    for (let d = first; d <= end || days.length % 7; d = addDays(d, 1)) days.push(d);
    return days;
}
function heading(mode: Mode, day: string) {
    if (mode === "month") return dayText(day, { month: "long", year: "numeric" });
    if (mode === "day") return dayText(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const a = weekStart(day), b = addDays(a, 6);
    const start = dayText(a, { month: "short", day: "numeric" });
    return a.slice(0, 7) === b.slice(0, 7) ? `${start} – ${Number(b.slice(8))}, ${b.slice(0, 4)}` : `${start} – ${shortDay(b)}`;
}
const Dot = ({ status }: { status: FollowUpStatus }) => <span className={cn("h-2 w-2 shrink-0 rounded-full", FOLLOW_UP_STATUS[status].dot)} aria-hidden />;

export function FollowUpCalendar({ onExportChange, onOverdue }: { onExportChange: (e: ExportRequest) => void; onOverdue: () => void }) {
    const { tz, open, canEdit } = useContactPage();
    const today = dayOf(new Date(), tz);
    const [mode, setMode] = useState<Mode>("month");
    const [day, setDay] = useState(today);
    const [text, setText] = useState("");
    const [status, setStatus] = useState("all");
    const [channel, setChannel] = useState("all");
    const search = useDebounce(text.trim(), 350);

    const days = useMemo(() => daysShown(mode, day), [mode, day]);
    const from = days[0], to = days[days.length - 1];
    const query = useMemo(() => ({ from, to, search: search || undefined, status, channel }), [from, to, search, status, channel]);
    const result = useFollowUpCalendar(query, true);
    useEffect(() => { onExportChange({ kind: "follow-ups", params: query }); }, [query, onExportChange]);

    const byDay = useMemo(() => {
        const map = new Map<string, FollowUp[]>();
        for (const f of result.data ?? []) { const d = dayOf(f.scheduled_at, tz); const list = map.get(d); if (list) list.push(f); else map.set(d, [f]); }
        return map;
    }, [result.data, tz]);
    const move = (n: number) => setDay((d) => (mode === "month" ? addMonths(d, n) : addDays(d, n * (mode === "week" ? 7 : 1))));
    const go = (to: "overdue" | "week" | "day") => (to === "overdue" ? onOverdue() : setMode(to));
    const ofDay = byDay.get(day) ?? [];
    const unit = mode;

    return (
        <>
            <div className="mb-4 flex flex-wrap gap-2.5">
                <SearchBox value={text} onChange={setText} placeholder="Search contact name, email or message…" />
                <div className="w-full sm:w-52">
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger aria-label="Follow-up status"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="all">All Follow-up Statuses</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{FOLLOW_UP_STATUS[s].label}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <ChannelSelect value={channel} onChange={setChannel} />
                {canEdit ? <Button className="w-full sm:w-auto" onClick={() => open({ kind: "schedule", day: day >= today ? day : undefined })}><Plus /> Schedule Follow-up</Button> : null}
            </div>
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_384px]">
                <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="icon" aria-label={`Previous ${unit}`} onClick={() => move(-1)}><ChevronLeft /></Button>
                        <h3 aria-live="polite" className="px-1 text-base font-bold sm:text-lg">{heading(mode, day)}</h3>
                        <Button variant="outline" size="icon" aria-label={`Next ${unit}`} onClick={() => move(1)}><ChevronRight /></Button>
                        <Button variant="outline" className="mr-auto" onClick={() => setDay(today)}>Today</Button>
                        <Segments label="Calendar view" value={mode} onChange={setMode} options={[{ value: "month", label: "Month" }, { value: "week", label: "Week" }, { value: "day", label: "Day" }]} />
                    </div>
                    {result.isError ? <LoadError message={contactError(result.error)} onRetry={() => result.refetch()} /> : (
                        <div aria-busy={result.isFetching} className={cn("transition-opacity", (result.isPending || result.isPlaceholderData) && "opacity-60")}>
                            {mode === "month" ? <Month days={days} day={day} today={today} byDay={byDay} onDay={setDay} /> : <Hours days={days} day={day} byDay={byDay} onDay={setDay} />}
                        </div>
                    )}
                    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]" aria-label="Colours">{LEGEND.map((s) => <li key={s} className="flex items-center gap-2"><Dot status={s} />{FOLLOW_UP_STATUS[s].label}</li>)}</ul>
                </div>
                <aside aria-label={`Follow-ups on ${shortDay(day)}`} className="min-w-0 self-start rounded-lg border border-border p-3.5">
                    <h3 className="mb-3 text-base font-bold">Follow-ups — {shortDay(day)}</h3>
                    {ofDay.length ? <ul className="space-y-3">{ofDay.map((f) => <DayCard key={f.id} f={f} contactLines={mode !== "month"} go={go} />)}</ul>
                        : <Empty title={result.isPending ? "Loading…" : "No follow-ups on this day"} />}
                </aside>
            </div>
        </>
    );
}

function DayCard({ f, contactLines, go }: { f: FollowUp; contactLines: boolean; go: (to: "overdue" | "week" | "day") => void }) {
    const { tz, open, canEdit } = useContactPage();
    const live = canEdit && (f.status === "scheduled" || f.status === "overdue");
    const action = "h-8 gap-1 px-1 text-[11.5px] font-medium";
    return (
        <li className="rounded-lg border border-border text-[13px]">
            <div className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 break-words font-bold">{f.contact.name} <span className="ml-1 whitespace-nowrap font-normal text-muted-foreground">#{f.contact.code}</span></p>
                    <span className="whitespace-nowrap font-medium">{fmtTime(f.scheduled_at, tz)}</span>
                </div>
                {contactLines ? <>
                    <p className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><a className="min-w-0 break-all text-primary hover:underline" href={`mailto:${f.contact.email}`}>{f.contact.email}</a></p>
                    {f.contact.phone ? <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" aria-hidden />{f.contact.phone}</p> : null}
                    <div className="flex items-center gap-3"><ChannelText channel={f.channel} /><FollowUpPill status={f.status} /></div>
                    <p className="flex items-start gap-2 break-words"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0 break-words">{f.title}</span></p>
                </> : <>
                    <div className="flex items-center gap-3"><ChannelText channel={f.channel} /><FollowUpPill status={f.status} /></div>
                    <p className="break-words">{f.title}</p>
                </>}
            </div>
            <div className="flex flex-wrap items-center justify-between border-t border-border px-1.5 py-1">
                <Button variant="ghost" size="sm" className={action} onClick={() => open({ kind: "fu-details", id: f.id })}><Eye /> View Details</Button>
                {live ? <>
                    <Button variant="ghost" size="sm" className={action} onClick={() => open({ kind: "fu-reschedule", followUp: f })}><CalendarClock /> Reschedule</Button>
                    <Button variant="ghost" size="sm" className={action} onClick={() => open({ kind: "fu-complete", followUp: f })}><CheckCircle2 /> Mark Complete</Button>
                </> : null}
                <FollowUpMenu followUp={f} go={go} />
            </div>
        </li>
    );
}

interface GridProps { days: string[]; day: string; byDay: Map<string, FollowUp[]>; onDay: (d: string) => void }

function Month({ days, day, today, byDay, onDay }: GridProps & { today: string }) {
    const { tz } = useContactPage();
    const month = day.slice(0, 7);
    return (
        <div className="overflow-hidden rounded-lg border border-border">
            <div className="grid grid-cols-7 bg-muted/40 text-center text-[13px] font-semibold">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="py-2">{d}</div>)}</div>
            <div className="grid grid-cols-7">
                {days.map((d) => {
                    const items = byDay.get(d) ?? [];
                    const out = !d.startsWith(month);
                    const on = d === day;
                    return (
                        <button
                            key={d} type="button" aria-pressed={on} aria-current={d === today ? "date" : undefined} onClick={() => onDay(d)}
                            aria-label={`${dayText(d, { month: "long", day: "numeric", year: "numeric" })}, ${items.length} follow-up${items.length === 1 ? "" : "s"}`}
                            className={cn("flex min-h-[56px] min-w-0 flex-col items-stretch gap-1 border-l border-t border-border p-1.5 text-left transition-colors [&:nth-child(7n+1)]:border-l-0 hover:bg-muted/40 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:min-h-[84px]",
                                on && "bg-blue-500/10 ring-1 ring-inset ring-blue-500 hover:bg-blue-500/10")}
                        >
                            <span className={cn("text-[13px] font-semibold", out && "font-normal text-muted-foreground", on && "text-blue-700 dark:text-blue-300", d === today && !on && "text-primary underline underline-offset-4")}>
                                {out ? <><span className="hidden sm:inline">{dayText(d, { month: "short" })} </span>{Number(d.slice(8))}</> : Number(d.slice(8))}
                            </span>
                            {/* On a phone only the dots fit; the list below shows the day. */}
                            <span className="flex flex-wrap gap-1 md:hidden">{items.slice(0, 4).map((f) => <Dot key={f.id} status={f.status} />)}</span>
                            <span className="hidden min-w-0 flex-col gap-1.5 md:flex">
                                {items.slice(0, PER_CELL).map((f) => (
                                    <span key={f.id} className="min-w-0 text-[11px] leading-tight">
                                        <span className="flex min-w-0 items-center gap-1.5"><Dot status={f.status} /><span className="truncate font-medium">{fmtTime(f.scheduled_at, tz)} {f.contact.name}</span></span>
                                        <FollowUpPill status={f.status} className="ml-3 mt-0.5 px-2 py-0.5 text-[10px]" />
                                    </span>
                                ))}
                                {items.length > PER_CELL ? <span className="pl-3 text-[11px] font-semibold text-muted-foreground">+{items.length - PER_CELL} more</span> : null}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/** Week and day: one row per hour, 9 AM to 6 PM or as far as the follow-ups reach. */
function Hours({ days, day, byDay, onDay }: GridProps) {
    const { tz, open } = useContactPage();
    const zone = zoneName(tz);
    const week = days.length > 1;
    const taken = days.flatMap((d) => (byDay.get(d) ?? []).map((f) => hourOf(f.scheduled_at, tz)));
    const start = Math.min(9, ...taken), end = Math.max(18, ...taken);
    const hours = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    // On a phone the week is wider than the screen: open it at the chosen day, and later only
    // move when that day is out of sight (the Today button), not under a finger that taps a day.
    const box = useRef<HTMLDivElement>(null);
    const chosen = useRef<HTMLButtonElement>(null);
    const first = days[0];
    const shownWeek = useRef("");
    useLayoutEffect(() => {
        const at = box.current, col = chosen.current;
        if (at && col) {
            const left = col.offsetLeft - HOUR_COL;
            const seen = left >= at.scrollLeft && col.offsetLeft + col.offsetWidth <= at.scrollLeft + at.clientWidth;
            if (shownWeek.current !== first || !seen) at.scrollLeft = left;
        }
        shownWeek.current = week ? first : "";
    }, [first, day, week]);
    const cols = { gridTemplateColumns: week ? `${HOUR_COL}px repeat(7, minmax(0, 1fr))` : "92px minmax(0, 1fr)" };
    return (
        <div ref={box} className="relative overflow-x-auto rounded-lg border border-border" tabIndex={week ? 0 : undefined} role="region" aria-label={week ? "Week by hour" : "Day by hour"}>
            <div className={cn(week && "min-w-[680px]")}>
                {week ? (
                    <div className="grid bg-muted/40 text-center text-xs font-semibold" style={cols}>
                        <div className="sticky left-0 z-10 bg-muted px-2 py-2 text-left text-xs leading-5">Time ({zone})</div>
                        {days.map((d) => <button key={d} ref={d === day ? chosen : undefined} type="button" aria-pressed={d === day} onClick={() => onDay(d)} className={cn("border-l border-border py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", d === day && "bg-blue-500/20 text-blue-700 dark:text-blue-300")}>{dayText(d, { weekday: "short", month: "short", day: "numeric" })}</button>)}
                    </div>
                ) : null}
                {hours.map((h) => (
                    <div key={h} className={cn("grid border-border", (week || h !== start) && "border-t")} style={cols}>
                        <div className={cn("px-2 py-2.5 text-xs font-medium", week && "sticky left-0 z-10 bg-card")}>{week ? hourText(h) : `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"} ${zone}`}</div>
                        {days.map((d) => (
                            <div key={d} className={cn("min-h-[42px] min-w-0 space-y-1 border-l border-border p-1", week && d === day && "bg-blue-500/10")}>
                                {(byDay.get(d) ?? []).filter((f) => hourOf(f.scheduled_at, tz) === h).map((f) => (
                                    <button key={f.id} type="button" onClick={() => (week ? onDay(d) : open({ kind: "fu-details", id: f.id }))}
                                        className={cn("block w-full min-w-0 rounded-md border border-current/10 p-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", FOLLOW_UP_STATUS[f.status].pill)}>
                                        {week ? <>
                                            <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-foreground"><Dot status={f.status} />{fmtTime(f.scheduled_at, tz)}</span>
                                            <span className="line-clamp-2 break-words pl-3.5 text-[11px] font-medium text-foreground">{f.contact.name}</span>
                                            <span className="ml-3.5 text-[10px] font-semibold">{FOLLOW_UP_STATUS[f.status].label}</span>
                                        </> : <span className="block px-1.5 py-0.5 text-[13px] text-foreground">
                                            <span className="flex flex-wrap items-center gap-2 font-semibold"><Dot status={f.status} />{fmtTime(f.scheduled_at, tz)} – {f.contact.name} <FollowUpPill status={f.status} /></span>
                                            <span className="mt-1 block break-words pl-4 text-muted-foreground">{CHANNEL_LABEL[f.channel]} • {f.title}</span>
                                        </span>}
                                    </button>
                                ))}
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
