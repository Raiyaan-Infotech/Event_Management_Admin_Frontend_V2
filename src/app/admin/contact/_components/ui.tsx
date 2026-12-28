"use client";

import { ReactNode, useEffect, useId, useRef, useState } from "react";
import {
    Calendar, Check, CheckCircle2, ChevronLeft, ChevronRight, ChevronsUpDown, Clock, Loader2, Mail, MessageCircle, Phone, RefreshCw, ShieldAlert, Archive, XCircle, AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { Channel, ContactCardInfo, ContactRow, ContactStatus, FollowUpStatus, PageInfo, TimelineEvent } from "@/hooks/use-contacts";
import { fmtDateTime, shortDay } from "./format";
import { useWords } from "./words";

/* ----------------------------------------------------------------- pills -- */

type Tone = { label: string; pill: string; dot: string; Icon: typeof Check | null };
export const CONTACT_STATUS: Record<ContactStatus, Tone> = {
    new: { label: "New", pill: "bg-blue-500/10 text-blue-700 dark:text-blue-300", dot: "bg-blue-600", Icon: null },
    in_progress: { label: "In Progress", pill: "bg-orange-500/10 text-orange-700 dark:text-orange-300", dot: "bg-orange-500", Icon: Clock },
    awaiting_reply: { label: "Awaiting Reply", pill: "bg-violet-500/10 text-violet-700 dark:text-violet-300", dot: "bg-violet-500", Icon: MessageCircle },
    resolved: { label: "Resolved", pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-600", Icon: CheckCircle2 },
    archived: { label: "Archived", pill: "bg-slate-500/10 text-slate-700 dark:text-slate-300", dot: "bg-slate-400", Icon: Archive },
    spam: { label: "Spam", pill: "bg-red-500/10 text-red-700 dark:text-red-300", dot: "bg-red-500", Icon: ShieldAlert },
};
export const FOLLOW_UP_STATUS: Record<FollowUpStatus, Tone> = {
    scheduled: { label: "Scheduled", pill: "bg-blue-500/10 text-blue-700 dark:text-blue-300", dot: "bg-blue-500", Icon: Clock },
    completed: { label: "Completed", pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500", Icon: CheckCircle2 },
    overdue: { label: "Overdue", pill: "bg-red-500/10 text-red-700 dark:text-red-300", dot: "bg-red-500", Icon: AlertCircle },
    cancelled: { label: "Cancelled", pill: "bg-slate-500/10 text-slate-700 dark:text-slate-300", dot: "bg-slate-400", Icon: XCircle },
};

function Pill({ tone, icon, className }: { tone: Tone; icon?: boolean; className?: string }) {
    return (
        <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", tone.pill, className)}>
            {icon ? (tone.Icon ? <tone.Icon className="h-3.5 w-3.5" aria-hidden /> : <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />) : null}
            {tone.label}
        </span>
    );
}
export const StatusPill = ({ status, className }: { status: ContactStatus; className?: string }) => <Pill tone={CONTACT_STATUS[status] ?? CONTACT_STATUS.new} icon className={className} />;
export const FollowUpPill = ({ status, className }: { status: FollowUpStatus; className?: string }) => <Pill tone={FOLLOW_UP_STATUS[status]} className={className} />;

export const CHANNEL_LABEL: Record<Channel, string> = { email: "Email", phone: "Phone" };
export function ChannelText({ channel }: { channel: Channel }) {
    const Icon = channel === "phone" ? Phone : Mail;
    return <span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /> {CHANNEL_LABEL[channel]}</span>;
}

/* ----------------------------------------------------- popups and drawers -- */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/**
 * Where the keyboard was on the page. A popup opened from a row's menu is opened by a menu item
 * that is gone by then, so the page remembers the button under it.
 */
let lastOnPage: HTMLElement | null = null;
export function useRememberFocus() {
    useEffect(() => {
        const onFocus = (e: FocusEvent) => {
            const el = e.target as HTMLElement;
            if (el.closest?.("main, header")) lastOnPage = el;
        };
        document.addEventListener("focusin", onFocus);
        return () => { document.removeEventListener("focusin", onFocus); lastOnPage = null; };
    }, []);
}

/** Keyboard use of an open popup: focus goes in, Tab stays in, focus returns where it was. */
function useFocusInside() {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const box = ref.current?.closest<HTMLElement>('[role="dialog"]') ?? ref.current;
        if (!box) return;
        const before = lastOnPage;
        (box.querySelector<HTMLElement>("[data-autofocus]") ?? ref.current)?.focus({ preventScroll: true });
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Tab" || !box.contains(document.activeElement)) return;
            const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent);
            const edge = e.shiftKey ? items[0] : items[items.length - 1];
            if (document.activeElement !== edge && document.activeElement !== ref.current) return;
            if (document.activeElement === ref.current && !e.shiftKey) return;
            e.preventDefault();
            (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
        };
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("keydown", onKey);
            if (before?.isConnected) before.focus({ preventScroll: true });
        };
    }, []);
    return ref;
}

/** Escape first closes an open dropdown or date picker, then the popup under it. */
const dropdownOpen = () => [...document.body.children].some((x) => (x as HTMLElement).style?.zIndex === "1000");

interface ShellProps { title: ReactNode; subtitle?: ReactNode; icon?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode }

function Shell({ title, subtitle, icon, children, footer, titleId, center }: ShellProps & { titleId: string; center?: boolean }) {
    const ref = useFocusInside();
    return (
        <div ref={ref} tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none">
            <div className={cn("shrink-0 px-5 pb-3 pt-5 sm:px-6", center ? "text-center" : "pr-14 sm:pr-14")}>
                {icon ? <div className={cn("mb-3 flex", center && "justify-center")}>{icon}</div> : null}
                <h2 id={titleId} className="text-lg font-bold leading-tight text-foreground">{title}</h2>
                {subtitle ? <div className="mt-1 text-[13px] text-muted-foreground">{subtitle}</div> : null}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-2 sm:px-6">{children}</div>
            {footer ? <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 px-5 pb-5 pt-4 sm:px-6">{footer}</div> : null}
        </div>
    );
}

/** Centre popup. */
export function Popup({ onClose, className, center, ...shell }: ShellProps & { className?: string; center?: boolean }) {
    const titleId = useId();
    return (
        <Dialog open onOpenChange={(open) => { if (!open && !dropdownOpen()) onClose(); }}>
            <DialogContent aria-labelledby={titleId} className={cn("flex max-w-[560px] flex-col overflow-hidden p-0", className)}>
                <Shell {...shell} center={center} onClose={onClose} titleId={titleId} />
            </DialogContent>
        </Dialog>
    );
}

/** Right-hand drawer, full width on a phone. */
export function Drawer({ onClose, ...shell }: ShellProps) {
    const titleId = useId();
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !dropdownOpen()) close.current(); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);
    return (
        <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
            <SheetContent role="dialog" aria-modal="true" aria-labelledby={titleId} className="flex w-full max-w-[100vw] flex-col p-0 sm:w-[480px]">
                <Shell {...shell} onClose={onClose} titleId={titleId} />
            </SheetContent>
        </Sheet>
    );
}

/* ------------------------------------------------------------ small parts -- */

export function Field({ label, required, htmlFor, children, className }: { label: string; required?: boolean; htmlFor?: string; children: ReactNode; className?: string }) {
    return (
        <div className={cn("min-w-0", className)}>
            <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-foreground">
                {label}{required ? <span className="text-destructive"> *</span> : null}
            </label>
            {children}
        </div>
    );
}

export const FormError = ({ message }: { message?: string }) => (message ? (
    <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-[13px] font-medium text-destructive">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {message}
    </p>
) : null);

export const Box = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("rounded-lg border border-border p-4", className)}>{children}</div>;
export const BoxTitle = ({ children }: { children: ReactNode }) => <h3 className="mb-3 text-[14px] font-semibold text-foreground">{children}</h3>;

export function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 py-1.5 text-[13px]">
            <span className="text-muted-foreground">{label}</span>
            <span className="min-w-0 break-words font-medium text-foreground">{children}</span>
        </div>
    );
}

/** Only a lead can have none: an app account may have just a mobile number. */
export const NO_EMAIL = "No email address";
export const EmailLink = ({ email, className }: { email: string | null; className?: string }) => (email
    ? <a className={cn("break-all text-primary hover:underline", className)} href={`mailto:${email}`}>{email}</a> : <span className="text-muted-foreground">{NO_EMAIL}</span>);

/** What was sent: a lead's event as [category, "Feb 14, 2027 · Chennai"], a message as [subject, text]. */
export const sentText = (row: ContactRow): [string | null | undefined, string | undefined] => (
    row.event_category !== undefined ? [row.event_category, `${shortDay(row.event_date!)} · ${row.event_location}`] : [row.subject, row.message]);

/** The small box at the top of a popup: who it is about. */
export function ContactCard({ contact, aside, extra }: { contact: ContactCardInfo; aside?: ReactNode; extra?: ReactNode }) {
    return (
        <Box className="bg-muted/30 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words font-semibold text-foreground"><span className="text-muted-foreground">#{contact.code}</span> <span className="ml-1">{contact.name}</span></p>
                {aside}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
                <span className="inline-flex min-w-0 items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="min-w-0 break-all">{contact.email ?? NO_EMAIL}</span></span>
                {contact.phone ? <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" aria-hidden />{contact.phone}</span> : null}
            </div>
            {extra}
        </Box>
    );
}

export const LoadingLines = ({ rows = 4 }: { rows?: number }) => (
    <div className="space-y-3" role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}</div>
);

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-destructive" aria-hidden />
            <p className="text-sm text-foreground">{message}</p>
            <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw /> Try again</Button>
        </div>
    );
}

export const Empty = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
    <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {hint ? <p className="max-w-sm text-[13px] text-muted-foreground">{hint}</p> : null}
        {action ? <div className="mt-3">{action}</div> : null}
    </div>
);

/** Dark = chosen, as on every toggle of this module's design. */
export function Segments<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
    return (
        <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg border border-border bg-card p-0.5">
            {options.map((o) => (
                <button
                    key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
                    className={cn("inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 [&_svg]:h-4 [&_svg]:w-4",
                        o.value === value ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted")}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

/** "Showing 1 to 6 of 124 messages" and the page buttons. */
export function PageFooter({ info, noun, onPage, words }: { info: PageInfo; noun: string; onPage: (page: number) => void; words?: boolean }) {
    const { page, limit, totalItems, totalPages } = info;
    if (!totalItems) return null;
    const pages = [...new Set([1, page - 1, page, page + 1, totalPages, ...(page <= 3 ? [2, 3, 4, 5] : [])])].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    return (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <p className="text-[13px] text-muted-foreground">Showing {(page - 1) * limit + 1} to {Math.min(page * limit, totalItems)} of {totalItems} {noun}</p>
            <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="outline" size={words ? "default" : "icon"} aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft />{words ? "Previous" : null}</Button>
                {pages.map((p, i) => (
                    <span key={p} className="contents">
                        {i > 0 && p - pages[i - 1] > 1 ? <span className="px-1 text-muted-foreground">…</span> : null}
                        <Button variant={p === page ? "default" : "outline"} size="icon" aria-label={`Page ${p}`} aria-current={p === page ? "page" : undefined} onClick={() => onPage(p)}>{p}</Button>
                    </span>
                ))}
                <Button variant="outline" size={words ? "default" : "icon"} aria-label="Next page" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>{words ? "Next" : null}<ChevronRight /></Button>
            </div>
        </nav>
    );
}

/* --------------------------------------------------------------- timeline -- */

const quoted = (s: unknown) => (s ? `“${s}”` : "");
const EVENT: Record<string, (d: Record<string, any>, tz: string) => [string, string]> = {
    status_changed: (d) => ["Status changed", `${CONTACT_STATUS[d.from as ContactStatus]?.label ?? d.from} to ${CONTACT_STATUS[d.to as ContactStatus]?.label ?? d.to}.${d.reason ? ` ${d.reason}.` : ""} ${quoted(d.note)}`],
    note_added: (d) => ["Internal note added", quoted(d.note)],
    reply_sent: (d) => ["Email sent", `${quoted(d.subject)} to ${d.to}.`],
    follow_up_scheduled: (d, tz) => ["Follow-up scheduled", `${quoted(d.title)} on ${fmtDateTime(d.scheduled_at, tz)}.`],
    follow_up_edited: (d, tz) => ["Follow-up edited", `${quoted(d.title)} on ${fmtDateTime(d.scheduled_at, tz)}.`],
    follow_up_rescheduled: (d, tz) => ["Follow-up rescheduled", `From ${fmtDateTime(d.from, tz)} to ${fmtDateTime(d.scheduled_at, tz)}. ${quoted(d.reason)}`],
    follow_up_completed: (d) => ["Follow-up completed", `${d.outcome}. ${quoted(d.note)}`],
    follow_up_cancelled: (d) => ["Follow-up cancelled", `${d.reason}. ${quoted(d.note)}`],
};

export function Timeline({ events, tz, extra }: { events: TimelineEvent[]; tz: string; extra?: (e: TimelineEvent) => ReactNode }) {
    const words = useWords();
    if (!events.length) return <p className="text-[13px] text-muted-foreground">No activity yet.</p>;
    return (
        <ol className="space-y-4">
            {events.map((e) => {
                const [title, text] = e.type === "received" ? words.received(e.details?.name) : EVENT[e.type]?.(e.details ?? {}, tz) ?? [e.type, ""];
                return (
                    <li key={e.id} className="relative pl-6 text-[13px] before:absolute before:bottom-[-18px] before:left-[4px] before:top-4 before:w-px before:bg-border last:before:hidden">
                        <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full bg-primary" aria-hidden />
                        <p className="font-semibold text-foreground">{title}{e.follow_up ? <span className="font-normal text-muted-foreground"> #{e.follow_up.code}</span> : null}</p>
                        {text.trim() ? <p className="whitespace-pre-wrap break-words text-muted-foreground">{text}</p> : null}
                        {extra?.(e)}
                        <p className="mt-0.5 text-xs text-muted-foreground">{fmtDateTime(e.created_at, tz)}{e.by ? ` by ${e.by}` : ""}</p>
                    </li>
                );
            })}
        </ol>
    );
}

/* --------------------------------------------------------------- combobox -- */

export interface ComboOption { value: string; label: string }

/** A select one can type in; works with the keyboard. `onSearch` = the server does the searching. */
export function Combobox({ id, value, label, options, onChange, onSearch, loading, placeholder }: {
    id: string; value: string; label?: string; options: ComboOption[]; onChange: (o: ComboOption) => void; onSearch?: (text: string) => void; loading?: boolean; placeholder: string;
}) {
    const [open, setOpen] = useState(false);
    const [typed, setTyped] = useState("");
    const [at, setAt] = useState(0);
    const box = useRef<HTMLDivElement>(null);
    const words = typed.trim().toLowerCase();
    const shown = onSearch || !words ? options : options.filter((o) => o.label.toLowerCase().includes(words));
    const chosen = label ?? options.find((o) => o.value === value)?.label ?? "";
    const search = (text: string) => { setTyped(text); setAt(0); onSearch?.(text); };
    const close = () => { setOpen(false); search(""); };
    const pick = (o?: ComboOption) => { if (o) { onChange(o); close(); } };

    useEffect(() => { if (open) box.current?.querySelector(`[data-at="${at}"]`)?.scrollIntoView({ block: "nearest" }); }, [at, open]);

    return (
        <div ref={box} className="relative" onBlur={(e) => { if (open && !box.current?.contains(e.relatedTarget as Node)) close(); }}>
            <input
                id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && shown[at] ? `${id}-${at}` : undefined}
                autoComplete="off" value={open ? typed : chosen} placeholder={open && chosen ? chosen : placeholder}
                onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onChange={(e) => { setOpen(true); search(e.target.value); }}
                onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault(); setOpen(true);
                        setAt((i) => Math.min(Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)), Math.max(0, shown.length - 1)));
                    } else if (e.key === "Enter") { e.preventDefault(); if (open) pick(shown[at]); } else if (e.key === "Escape" && open) { e.preventDefault(); e.nativeEvent.stopImmediatePropagation(); close(); }
                }}
                className="h-9 w-full truncate rounded-md border border-input bg-card pl-3 pr-9 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15"
            />
            {loading ? <Loader2 className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" aria-hidden /> : <ChevronsUpDown className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />}
            {open ? (
                <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-10 z-30 max-h-56 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg">
                    {shown.map((o, i) => (
                        <li
                            key={o.value} id={`${id}-${i}`} data-at={i} role="option" aria-selected={o.value === value}
                            onPointerDown={(e) => { e.preventDefault(); pick(o); }} onPointerMove={() => setAt(i)}
                            className={cn("flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-[13px]", i === at && "bg-muted")}
                        >
                            <span className="min-w-0 break-words">{o.label}</span>{o.value === value ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden /> : null}
                        </li>
                    ))}
                    {!shown.length ? <li className="px-2.5 py-2 text-[13px] text-muted-foreground">{loading ? "Searching…" : "Nothing found"}</li> : null}
                </ul>
            ) : null}
        </div>
    );
}

export const CalendarText = ({ children }: { children: ReactNode }) => <span className="inline-flex items-start gap-2"><Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span>{children}</span></span>;
