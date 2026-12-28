"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, CheckCircle2, Download, List, Mail, Timer, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissionCheck } from "@/hooks/use-permission";
import { contactError, useContactExport, useContactOptions, useContactStats, useInbox } from "@/hooks/use-contacts";
import { ContactPage, ContactPageContext, Modal } from "./page-context";
import { LoadError, LoadingLines, Segments, useRememberFocus } from "./ui";
import { MessageList } from "./message-list";
import { useWords } from "./words";

const FollowUpView = dynamic(() => import("./follow-up-view").then((m) => m.FollowUpView), { loading: () => <LoadingLines rows={6} /> });
const ModalHost = dynamic(() => import("./modal-host").then((m) => m.ModalHost));

export type ExportRequest = { kind: "messages" | "follow-ups"; params: Record<string, unknown> };

const STATS = [
    { key: "total", label: null, Icon: Mail, tone: "bg-rose-500/10 text-rose-600", dot: false },
    { key: "new", label: "New", Icon: Mail, tone: "bg-emerald-500/10 text-emerald-600", dot: true },
    { key: "in_progress", label: "In Progress", Icon: Timer, tone: "bg-orange-500/10 text-orange-600", dot: false },
    { key: "resolved", label: "Resolved", Icon: CheckCircle2, tone: "bg-emerald-500/10 text-emerald-600", dot: false },
    { key: "archived_spam", label: "Archived / Spam", Icon: Trash2, tone: "bg-rose-500/10 text-rose-600", dot: false },
] as const;

function Stats() {
    const words = useWords();
    const { data, isError } = useContactStats();
    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 xl:gap-4">
            {STATS.map(({ key, label, Icon, tone, dot }) => (
                <div key={key} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-4 first:col-span-2 sm:first:col-span-1 xl:gap-4 xl:px-5">
                    <span className={cn("relative grid h-11 w-11 shrink-0 place-items-center rounded-xl", tone)}>
                        <Icon className="h-5 w-5" aria-hidden />
                        {dot ? <span className="absolute right-2 top-2.5 h-2 w-2 rounded-full bg-emerald-600 ring-2 ring-card" /> : null}
                    </span>
                    <div className="min-w-0">
                        <p className="text-[13px] text-muted-foreground">{label ?? words.total}</p>
                        {data ? <p className="text-2xl font-bold leading-tight tabular-nums">{data[key]}</p> : isError ? <p className="text-2xl font-bold">—</p> : <Skeleton className="mt-1 h-6 w-12" />}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function ContactContent() {
    useRememberFocus();
    const { permission } = useInbox();
    const words = useWords();
    const router = useRouter();
    const pathname = usePathname();
    const search = useSearchParams();
    const view = search.get("view") === "follow-ups" ? "follow-ups" : "list";
    const followUpId = Number(search.get("follow_up")) || null;
    const messageId = Number(search.get("message")) || null;

    const { hasPermission } = usePermissionCheck();
    const canEdit = hasPermission(`${permission}.edit`);
    const canDelete = hasPermission(`${permission}.delete`);
    const options = useContactOptions();
    const exportCsv = useContactExport();
    const [modal, setModal] = useState<Modal | null>(null);
    /** What Export downloads: the view on the screen reports its own filters. */
    const [toExport, setToExport] = useState<ExportRequest | null>(null);

    const page = useMemo<ContactPage | null>(() => (options.data ? {
        tz: options.data.timezone, options: options.data, canEdit, canDelete, open: setModal, close: () => setModal(null),
    } : null), [options.data, canEdit, canDelete]);

    const setView = (next: string) => { setToExport(null); router.replace(next === "list" ? pathname : `${pathname}?view=${next}`, { scroll: false }); };
    // The bell links to one follow-up, /admin/contact?view=follow-ups&follow_up=48; the bell and
    // the alert email link to one message, /admin/contact?message=124
    const linked = useMemo<Modal | null>(() => (followUpId ? { kind: "fu-details", id: followUpId } : messageId ? { kind: "details", id: messageId } : null), [followUpId, messageId]);
    const shown = modal ?? linked;
    const inPage = useMemo(() => {
        if (!page || !linked) return page;
        // Only the address changes, so not router.replace: that asks the server first and the drawer would wait.
        const leave = (next: Modal | null) => { setModal(next); window.history.replaceState(null, "", view === "list" ? pathname : `${pathname}?view=${view}`); };
        return { ...page, open: leave, close: () => leave(null) };
    }, [page, linked, view, pathname]);

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold sm:text-3xl">{words.title}</h1>
                <p className="mt-1 text-muted-foreground">{words.subtitle}</p>
            </div>
            <Stats />
            <section aria-label={words.section} className="rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center gap-3">
                    <h2 className="mr-auto text-lg font-bold">{words.section}</h2>
                    <Segments
                        label="View" value={view} onChange={setView}
                        options={[{ value: "list", label: <><List aria-hidden /> List View</> }, { value: "follow-ups", label: <><CalendarDays aria-hidden /> Follow-up Calendar</> }]}
                    />
                    <Button variant="outline" disabled={!toExport} isLoading={exportCsv.isPending} onClick={() => toExport && exportCsv.mutate(toExport)}>
                        {exportCsv.isPending ? null : <Download />} Export
                    </Button>
                </div>
                {inPage ? (
                    <ContactPageContext.Provider value={inPage}>
                        {view === "list" ? <MessageList onExportChange={setToExport} /> : <FollowUpView onExportChange={setToExport} />}
                        {shown ? <ModalHost modal={shown} /> : null}
                    </ContactPageContext.Provider>
                ) : options.isError ? <LoadError message={contactError(options.error)} onRetry={() => options.refetch()} /> : <LoadingLines rows={6} />}
            </section>
        </div>
    );
}
