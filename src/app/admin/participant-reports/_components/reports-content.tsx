"use client";

import { useState } from "react";
import { Ban, CheckCircle2, Clock, Eye, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";
import { usePermissionCheck } from "@/hooks/use-permission";
import { contactError } from "@/hooks/use-contacts";
import { ParticipantReport, ReportStatus, useParticipantReports, useReportBlock, useReportOptions, useReportStatus } from "@/hooks/use-participant-reports";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDate, fmtDateTime, fmtTime } from "@/app/admin/contact/_components/format";
import { SearchBox } from "@/app/admin/contact/_components/message-list";
import { Empty, Field, LoadError, LoadingLines, PageFooter, Popup, Row, Segments, useRememberFocus } from "@/app/admin/contact/_components/ui";

const PILL = {
    open: { label: "Open", tone: "bg-orange-500/10 text-orange-700 dark:text-orange-300", Icon: Clock },
    closed: { label: "Closed", tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", Icon: CheckCircle2 },
} as const;

function ReportPill({ status }: { status: ReportStatus }) {
    const { label, tone, Icon } = PILL[status];
    return <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", tone)}><Icon className="h-3.5 w-3.5" aria-hidden /> {label}</span>;
}

const BlockedPill = ({ report }: { report: ParticipantReport }) => (report.participant.is_blocked
    ? <span className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300"><Ban className="h-3.5 w-3.5" aria-hidden /> Blocked</span>
    : null);

const times = (n: number) => (n > 1 ? `Reported ${n} times` : null);

/** The organizer's own choices (client portal, Block Participant), so both sides use the same words. */
const BLOCK_REASONS = ["Misuse / Spam", "Duplicate Account", "Temporary Restriction", "Other"];

/** Block or unblock, asked first. The block is for this event; the account stays as it is. */
function BlockPopup({ report, onBack, onDone }: { report: ParticipantReport; onBack: () => void; onDone: () => void }) {
    const change = useReportBlock();
    const [reason, setReason] = useState(BLOCK_REASONS[0]);
    const [note, setNote] = useState("");
    const { is_blocked: blocked, block_reason: blockedFor } = report.participant;
    const event = report.event.name ?? "this event";
    const save = () => change.mutate({ id: report.id, is_blocked: !blocked, ...(blocked ? {} : { block_reason: reason, block_note: note.trim() }) }, { onSuccess: onDone });
    return (
        <Popup
            title={`${blocked ? "Unblock" : "Block"} ${report.reported.name}?`} onClose={onBack} className="max-w-[480px]"
            footer={<>
                <Button variant="outline" disabled={change.isPending} onClick={onBack}>Cancel</Button>
                <Button variant={blocked ? "default" : "destructive"} isLoading={change.isPending} onClick={save}>{blocked ? "Unblock" : "Block"}</Button>
            </>}
        >
            {blocked ? (
                <div className="space-y-2 text-[13px]">
                    {blockedFor ? <p>Blocked for: <span className="font-semibold">{blockedFor}</span></p> : null}
                    <p className="text-muted-foreground">They can use {event} in the app again, with their earlier details.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    <p className="text-[13px] text-muted-foreground">They can no longer open {event} in the app or join it again. Their account and other events are not affected.</p>
                    <Field label="Reason" required>
                        <Select value={reason} onValueChange={setReason}>
                            <SelectTrigger aria-label="Reason"><SelectValue /></SelectTrigger>
                            <SelectContent>{BLOCK_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                        </Select>
                    </Field>
                    <Field label="Note" htmlFor="block-note">
                        <Textarea id="block-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
                        <p className="mt-1 text-xs text-muted-foreground">The organizer can read the reason and this note.</p>
                    </Field>
                </div>
            )}
        </Popup>
    );
}

function ReportPopup({ report, tz, canEdit, onBlock, onClose }: { report: ParticipantReport; tz: string; canEdit: boolean; onBlock: () => void; onClose: () => void }) {
    const change = useReportStatus();
    const { reported, reporter, participant } = report;
    const open = report.status === "open";
    const renamed = reported.name_now && reported.name_now !== reported.name;
    return (
        <Popup
            title={`Report #${report.code}`} subtitle={<span className="flex flex-wrap gap-1.5"><ReportPill status={report.status} /><BlockedPill report={report} /></span>} onClose={onClose}
            footer={<>
                <Button variant="outline" onClick={onClose}>Back</Button>
                {canEdit && participant.state === "in_event" ? (
                    <Button variant="outline" disabled={change.isPending} onClick={onBlock} className={cn(!participant.is_blocked && "text-destructive hover:text-destructive dark:text-red-300 dark:hover:text-red-300")}>
                        <Ban /> {participant.is_blocked ? "Unblock" : "Block"}
                    </Button>
                ) : null}
                {canEdit ? (
                    <Button isLoading={change.isPending} onClick={() => change.mutate({ id: report.id, status: open ? "closed" : "open" }, { onSuccess: onClose })}>
                        {change.isPending ? null : open ? <CheckCircle2 /> : <RotateCcw />} {open ? "Close report" : "Open again"}
                    </Button>
                ) : null}
            </>}
        >
            <Row label="Reported person">
                <span className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- the photo itself may be what was reported */}
                    {reported.photo_now ? <img src={reported.photo_now} alt={`Profile photo of ${reported.name}`} className="h-14 w-14 shrink-0 rounded-lg object-cover" /> : null}
                    <span className="min-w-0 break-words">
                        {reported.name}
                        {renamed ? <span className="block font-normal text-muted-foreground">Name now: {reported.name_now}</span> : null}
                        <span className="block font-normal text-muted-foreground">Account ID {reported.id}</span>
                    </span>
                </span>
            </Row>
            <Row label="Reason">{report.reason_label}</Row>
            <Row label="Note"><span className={cn("whitespace-pre-wrap", !report.note && "font-normal text-muted-foreground")}>{report.note ?? "No note"}</span></Row>
            <Row label="Event">{report.event.name ?? "—"}</Row>
            <Row label="In this event">
                {participant.state === "team" ? "Organizer or contact person. The organizer does not see this report."
                    : participant.state === "left" ? "No longer in the event"
                        : participant.is_blocked ? <>Blocked{participant.blocked_at ? ` on ${fmtDateTime(participant.blocked_at, tz)}` : ""}<span className="block font-normal text-muted-foreground">{[participant.block_reason, participant.block_note].filter(Boolean).join(". ")}</span></>
                            : "Participant"}
            </Row>
            <Row label="Reported by">{reporter.name}{reporter.id ? <span className="block font-normal text-muted-foreground">Account ID {reporter.id}</span> : null}</Row>
            <Row label="Reported on">{fmtDateTime(report.created_at, tz)}</Row>
            {report.times_reported > 1 ? <Row label="Last reported">{fmtDateTime(report.last_reported_at, tz)} ({report.times_reported} times)</Row> : null}
            {report.closed_at ? <Row label="Closed">{fmtDateTime(report.closed_at, tz)}{report.closed_by ? ` by ${report.closed_by}` : ""}</Row> : null}
        </Popup>
    );
}

export default function ReportsContent() {
    useRememberFocus();
    const canEdit = usePermissionCheck().hasPermission("participant_reports.edit");
    const options = useReportOptions();
    const [status, setStatus] = useState<ReportStatus>("open");
    const [reason, setReason] = useState("all");
    const [typed, setTyped] = useState("");
    const [wanted, setWanted] = useState(1);
    const [shown, setShown] = useState<ParticipantReport | null>(null);
    const [blocking, setBlocking] = useState(false);
    const search = useDebounce(typed.trim(), 350);
    const list = useParticipantReports({ status, reason: reason === "all" ? undefined : reason, search: search || undefined, page: wanted, limit: 10 });
    const { rows = [], counts, pagination } = list.data ?? {};
    const tz = options.data?.timezone;
    const filtered = reason !== "all" || !!search;

    // The last report of the last page was closed: one page back.
    if (pagination && !list.isPlaceholderData && wanted > 1 && wanted > pagination.totalPages) setWanted(Math.max(1, pagination.totalPages));

    const label = (s: ReportStatus) => `${PILL[s].label}${counts ? ` (${counts[s]})` : ""}`;
    const reset = () => { setReason("all"); setTyped(""); setWanted(1); };
    const failed = list.isError ? list : options.isError ? options : null;

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold sm:text-3xl">Participant Reports</h1>
                <p className="mt-1 text-muted-foreground">People reported by other participants in the mobile app. The reported person is not told.</p>
            </div>
            <section aria-label="Reports" className="rounded-xl border border-border bg-card p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center gap-2.5">
                    <Segments
                        label="Status" value={status} onChange={(s) => { setStatus(s); setWanted(1); }}
                        options={[{ value: "open", label: label("open") }, { value: "closed", label: label("closed") }]}
                    />
                    <SearchBox value={typed} onChange={(v) => { setTyped(v); setWanted(1); }} placeholder="Search by name, event or ID" />
                    <div className="w-full sm:w-60">
                        <Select value={reason} onValueChange={(v) => { setReason(v); setWanted(1); }}>
                            <SelectTrigger aria-label="Reason"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Reasons</SelectItem>
                                {options.data?.reasons.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {failed ? <LoadError message={contactError(failed.error)} onRetry={() => failed.refetch()} />
                    : !list.data || !tz ? <LoadingLines rows={6} />
                        : !rows.length ? (filtered
                            ? <Empty title="No reports match" action={<Button variant="outline" size="sm" onClick={reset}>Reset filters</Button>} />
                            : <Empty title={status === "open" ? "No open reports" : "No closed reports"} hint={status === "open" ? "When a participant reports somebody in the app, it appears here." : undefined} />)
                            : (
                                <div aria-busy={list.isPlaceholderData} className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
                                    {/* Phone and small tablet: cards, so nothing scrolls sideways. */}
                                    <ul className="space-y-3 xl:hidden">
                                        {rows.map((r) => (
                                            <li key={r.id}>
                                                <button type="button" onClick={() => setShown(r)} className="w-full rounded-lg border border-border p-3 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                                                    <span className="flex items-start justify-between gap-3">
                                                        <span className="min-w-0 break-words font-semibold">#{r.code} · {r.reported.name}</span><span className="flex shrink-0 flex-col items-end gap-1"><ReportPill status={r.status} /><BlockedPill report={r} /></span>
                                                    </span>
                                                    <span className="mt-1 block font-medium">{r.reason_label}</span>
                                                    {r.note ? <span className="line-clamp-2 break-words text-muted-foreground">{r.note}</span> : null}
                                                    <span className="mt-1 block break-words text-xs text-muted-foreground">{r.event.name ?? "—"} · by {r.reporter.name}</span>
                                                    <span className="block text-xs text-muted-foreground">{fmtDateTime(r.last_reported_at, tz)}{times(r.times_reported) ? ` · ${times(r.times_reported)}` : ""}</span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                    <div className="hidden overflow-x-auto rounded-lg border border-border xl:block">
                                        <Table className="min-w-[940px] table-fixed [&_td]:px-2.5 [&_th]:px-2.5">
                                            <TableHeader>
                                                <TableRow className="bg-muted/40">
                                                    <TableHead className="w-[170px]">ID / Reported</TableHead>
                                                    <TableHead>Reason / Note</TableHead>
                                                    <TableHead className="w-[180px]">Event</TableHead>
                                                    <TableHead className="w-[140px]">Reported by</TableHead>
                                                    <TableHead className="w-[150px]">Last reported</TableHead>
                                                    <TableHead className="w-[104px]">Status</TableHead>
                                                    <TableHead className="w-[72px] text-right">Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {rows.map((r) => (
                                                    <TableRow key={r.id} className="text-[13px]">
                                                        <TableCell className="break-words"><span className="block font-semibold">#{r.code}</span>{r.reported.name}</TableCell>
                                                        <TableCell>
                                                            <p className="font-semibold">{r.reason_label}</p>
                                                            {r.note ? <p className="line-clamp-2 break-words text-xs text-muted-foreground">{r.note}</p> : null}
                                                        </TableCell>
                                                        <TableCell className="break-words">{r.event.name ?? "—"}</TableCell>
                                                        <TableCell className="break-words">{r.reporter.name}</TableCell>
                                                        <TableCell>{fmtDate(r.last_reported_at, tz)}<br />{fmtTime(r.last_reported_at, tz)}{times(r.times_reported) ? <span className="block text-xs text-muted-foreground">{times(r.times_reported)}</span> : null}</TableCell>
                                                        <TableCell><span className="flex flex-col gap-1"><ReportPill status={r.status} /><BlockedPill report={r} /></span></TableCell>
                                                        <TableCell className="text-right"><Button variant="ghost" size="icon" aria-label={`View report ${r.code}`} onClick={() => setShown(r)}><Eye /></Button></TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                    {pagination ? <PageFooter info={pagination} noun="reports" onPage={setWanted} /> : null}
                                </div>
                            )}
            </section>
            {shown && tz ? (blocking
                ? <BlockPopup report={shown} onBack={() => setBlocking(false)} onDone={() => { setBlocking(false); setShown(null); }} />
                : <ReportPopup report={shown} tz={tz} canEdit={canEdit} onBlock={() => setBlocking(true)} onClose={() => setShown(null)} />) : null}
        </div>
    );
}
