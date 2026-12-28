"use client";

import { ReactNode, useMemo, useState } from "react";
import { AlertTriangle, CalendarPlus, CheckCircle2, Info, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDebounce } from "@/hooks/use-debounce";
import { useTimezones } from "@/hooks/use-timezones";
import {
    Channel, ContactCardInfo, contactError, contactWrites, FollowUp, useContactList, useContactWrite, useFollowUp, useFollowUpHistory, WhenPayload,
} from "@/hooks/use-contacts";
import { clockOf, dayOf, fmtDate, fmtDateTime, fmtTime, reminderText, zoneName } from "./format";
import { NotesDrawer, Round, Tick } from "./message-modals";
import { useContactPage } from "./page-context";
import { Box, BoxTitle, CHANNEL_LABEL, ChannelText, Combobox, ContactCard, EmailLink, Drawer, Empty, Field, FollowUpPill, FormError, LoadError, LoadingLines, Popup, Row, Segments, Timeline } from "./ui";
import { useWords } from "./words";

const MAX = 2000;

/* ------------------------------------------------- date, time, reminder -- */

const whenOf = (f: FollowUp): WhenPayload => ({ date: dayOf(f.scheduled_at, f.timezone), time: clockOf(f.scheduled_at, f.timezone), timezone: f.timezone, reminder_minutes: f.reminder_minutes });

/** A follow-up is the team's own reminder: said where it is written. */
const ReminderOnly = () => (
    <p className="flex items-start gap-2 rounded-lg bg-blue-500/10 px-3 py-2.5 text-[13px] text-blue-700 dark:text-blue-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> This is a reminder for you and your team. Nothing is sent to the customer.
    </p>
);

/** A new date or time takes the server's "already passed" message away; saving asks again. */
const whenChange = (setWhen: (v: WhenPayload) => void, write: ReturnType<typeof useContactWrite>) => (v: WhenPayload) => {
    setWhen(v);
    if (write.isError) write.reset();
};

function WhenFields({ value, onChange, labels = ["Date", "Time"], required = true }: { value: WhenPayload; onChange: (v: WhenPayload) => void; labels?: [string, string]; required?: boolean }) {
    const { options } = useContactPage();
    const { data: zones, isPending } = useTimezones();
    const zoneOptions = useMemo(() => {
        const list = (zones ?? []).map((z) => ({ value: z.value, label: z.label }));
        return list.some((z) => z.value === value.timezone) ? list : [{ value: value.timezone, label: value.timezone }, ...list];
    }, [zones, value.timezone]);
    const set = (part: Partial<WhenPayload>) => onChange({ ...value, ...part });
    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <Field label={labels[0]} required><DatePicker value={value.date} minDate={new Date()} placeholder="Choose a date" onChange={(date) => set({ date })} /></Field>
            <Field label={labels[1]} required htmlFor="fu-time"><Input id="fu-time" type="time" value={value.time} onChange={(e) => set({ time: e.target.value })} /></Field>
            <Field label="Timezone" required={required} htmlFor="fu-zone"><Combobox id="fu-zone" value={value.timezone} options={zoneOptions} loading={isPending} placeholder="Search a timezone" onChange={(o) => set({ timezone: o.value })} /></Field>
            <Field label="Reminder" required={required}>
                <Select value={String(value.reminder_minutes)} onValueChange={(v) => set({ reminder_minutes: Number(v) })}>
                    <SelectTrigger aria-label="Reminder"><SelectValue /></SelectTrigger>
                    <SelectContent>{options.reminders.map((m) => <SelectItem key={m} value={String(m)}>{reminderText(m)}</SelectItem>)}</SelectContent>
                </Select>
            </Field>
        </div>
    );
}

function ChannelField({ value, onChange }: { value: Channel; onChange: (v: Channel) => void }) {
    const { options } = useContactPage();
    return (
        <Field label="Contact Channel" required>
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger aria-label="Contact Channel"><SelectValue /></SelectTrigger>
                <SelectContent>{options.channels.map((c) => <SelectItem key={c} value={c}>{CHANNEL_LABEL[c]}</SelectItem>)}</SelectContent>
            </Select>
        </Field>
    );
}

const Picked = ({ label, value, onChange, options, autoFocus }: { label: string; value: string; onChange: (v: string) => void; options: string[]; autoFocus?: boolean }) => (
    <Field label={label} required>
        <Select value={value} onValueChange={onChange}>
            <SelectTrigger aria-label={label} data-autofocus={autoFocus ? "" : undefined}><SelectValue placeholder="Choose one" /></SelectTrigger>
            <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
        </Select>
    </Field>
);

/** Who and which follow-up, at the top of its popups. */
function FollowUpCard({ f, when }: { f: FollowUp; when?: boolean }) {
    return (
        <ContactCard contact={f.contact} aside={<FollowUpPill status={f.status} />} extra={(
            <div className="mt-3 border-t border-border pt-2">
                <Row label="Follow-up ID">#{f.code}</Row>
                {when ? <><Row label="Follow-up Title">{f.title}</Row><Row label="Scheduled">{fmtDateTime(f.scheduled_at, f.timezone)} {zoneName(f.timezone)}</Row><Row label="Channel"><ChannelText channel={f.channel} /></Row></> : null}
            </div>
        )} />
    );
}

/* -------------------------------------------------------------- schedule -- */

/** 10 AM, or the next full hour when that has passed today. */
const firstTime = (day: string | undefined, tz: string) => {
    const now = new Date().toISOString();
    if (day !== dayOf(now, tz) || clockOf(now, tz) < "10:00") return "10:00";
    return `${String(Math.min(23, Number(clockOf(now, tz).slice(0, 2)) + 1)).padStart(2, "0")}:00`;
};

export function SchedulePopup({ contact: given, day }: { contact?: ContactCardInfo; day?: string }) {
    const words = useWords();
    const thing = words.thing.toLowerCase();
    const { tz, close } = useContactPage();
    const write = useContactWrite();
    const [contact, setContact] = useState<ContactCardInfo | null>(given ?? null);
    const [typed, setTyped] = useState("");
    const search = useDebounce(typed.trim(), 300);
    const found = useContactList({ search: search || undefined, page: 1, limit: 20 });
    const contacts = found.data?.data ?? [];
    const [title, setTitle] = useState("");
    const [channel, setChannel] = useState<Channel>("email");
    const [when, setWhen] = useState<WhenPayload>(() => ({ date: day ?? "", time: firstTime(day, tz), timezone: tz, reminder_minutes: 30 }));
    const [notes, setNotes] = useState("");
    const changeWhen = whenChange(setWhen, write);
    const ready = contact && title.trim() && when.date && when.time;
    const save = () => contact && write.mutate(contactWrites.schedule({ ...when, contact_id: contact.id, title, channel, notes }), { onSuccess: close });
    const name = (c: ContactCardInfo) => `${c.name} — #${c.code}`;
    return (
        <Popup title="Schedule New Follow-up" onClose={close} className="max-w-[720px]"
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button disabled={!ready} isLoading={write.isPending} onClick={save}>Schedule Follow-up</Button></>}>
            <div className="space-y-4">
                <ReminderOnly />
                <div className="grid items-start gap-4 sm:grid-cols-2">
                    <Field label={`Select ${words.thing}`} required htmlFor="fu-contact">
                        <Combobox id="fu-contact" value={contact ? String(contact.id) : ""} label={contact ? name(contact) : ""} placeholder={`Search a ${thing}`} loading={found.isFetching}
                            options={contacts.map((c) => ({ value: String(c.id), label: name(c) }))} onSearch={setTyped} onChange={(o) => setContact(contacts.find((c) => String(c.id) === o.value) ?? null)} />
                    </Field>
                    {contact ? <ContactCard contact={contact} /> : <Box className="text-[13px] text-muted-foreground">Choose the {thing} this follow-up is for.</Box>}
                </div>
                <Field label="Follow-up Title" required htmlFor="fu-title"><Input id="fu-title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter follow-up title" /></Field>
                <ChannelField value={channel} onChange={setChannel} />
                <WhenFields value={when} onChange={changeWhen} labels={["Follow-up Date", "Time"]} />
                <Field label="Notes" htmlFor="fu-notes"><Textarea id="fu-notes" rows={3} maxLength={MAX} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add notes..." /></Field>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

/* ------------------------------------------------------ edit, reschedule -- */

export function EditPopup({ f }: { f: FollowUp }) {
    const { close } = useContactPage();
    const write = useContactWrite();
    const [title, setTitle] = useState(f.title);
    const [channel, setChannel] = useState<Channel>(f.channel);
    const [when, setWhen] = useState(() => whenOf(f));
    const [notes, setNotes] = useState(f.notes ?? "");
    const changeWhen = whenChange(setWhen, write);
    const save = () => write.mutate(contactWrites.editFollowUp(f.id, { ...when, title, channel, notes }), { onSuccess: close });
    return (
        <Popup title="Edit Follow-up" onClose={close} className="max-w-[640px]"
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button disabled={!title.trim() || !notes.trim() || !when.date || !when.time} isLoading={write.isPending} onClick={save}>Save Changes</Button></>}>
            <div className="space-y-4">
                <ReminderOnly />
                <FollowUpCard f={f} />
                <Field label="Follow-up Title" required htmlFor="fu-title"><Input id="fu-title" data-autofocus maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
                <ChannelField value={channel} onChange={setChannel} />
                <WhenFields value={when} onChange={changeWhen} />
                <Field label="Follow-up Notes" required htmlFor="fu-notes"><Textarea id="fu-notes" rows={3} maxLength={MAX} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

export function ReschedulePopup({ f }: { f: FollowUp }) {
    const { close } = useContactPage();
    const write = useContactWrite();
    const [when, setWhen] = useState(() => whenOf(f));
    const [reason, setReason] = useState("");
    const changeWhen = whenChange(setWhen, write);
    const save = () => write.mutate(contactWrites.reschedule(f.id, { ...when, reason }), { onSuccess: close });
    return (
        <Popup title="Reschedule Follow-up" subtitle={`Follow-up #${f.code} — ${f.contact.name}`} onClose={close} className="max-w-[640px]"
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button disabled={!when.date || !when.time} isLoading={write.isPending} onClick={save}>Reschedule</Button></>}>
            <div className="space-y-4">
                <FollowUpCard f={f} when />
                <section><BoxTitle>New Schedule</BoxTitle><WhenFields value={when} onChange={changeWhen} labels={["New Date", "New Time"]} /></section>
                <Field label="Reschedule Reason" htmlFor="fu-reason"><Textarea id="fu-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Enter the reason..." /></Field>
                <p className="flex items-center gap-2 rounded-lg bg-blue-500/10 px-3 py-2.5 text-[13px] text-blue-700 dark:text-blue-300"><Info className="h-4 w-4 shrink-0" aria-hidden /> Existing reminder will be updated.</p>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

/* ------------------------------------------------------ complete, cancel -- */

export function CompletePopup({ f }: { f: FollowUp }) {
    const { close, open, options } = useContactPage();
    const write = useContactWrite();
    const [outcome, setOutcome] = useState("");
    const [notes, setNotes] = useState("");
    const [again, setAgain] = useState(false);
    const save = () => write.mutate(contactWrites.complete(f.id, { outcome, notes }), { onSuccess: () => (again ? open({ kind: "schedule", contact: f.contact }) : close()) });
    return (
        <Popup title="Mark Follow-up as Complete" icon={<Round className="bg-emerald-500/10 text-emerald-600"><CheckCircle2 /></Round>} onClose={close}
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button className="bg-emerald-700 text-white hover:bg-emerald-800" disabled={!outcome} isLoading={write.isPending} onClick={save}>Mark as Complete</Button></>}>
            <div className="space-y-4">
                <FollowUpCard f={f} when />
                <Picked autoFocus label="Completion Outcome" value={outcome} onChange={setOutcome} options={options.outcomes} />
                <Field label="Completion Notes (Optional)" htmlFor="fu-notes"><Textarea id="fu-notes" rows={3} maxLength={MAX} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add completion notes..." /></Field>
                <Tick id="fu-again" checked={again} onChange={setAgain}>Create another follow-up</Tick>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

export function CancelPopup({ f }: { f: FollowUp }) {
    const words = useWords();
    const { close, options } = useContactPage();
    const write = useContactWrite();
    const [reason, setReason] = useState(options.cancel_reasons[0]);
    const [note, setNote] = useState("");
    return (
        <Popup center title="Cancel Follow-up?" icon={<Round className="bg-red-500/10 text-red-600"><Trash2 /></Round>} onClose={close} className="max-w-[480px]"
            footer={<><Button variant="outline" onClick={close}>Keep Follow-up</Button><Button variant="destructive" isLoading={write.isPending} onClick={() => write.mutate(contactWrites.cancel(f.id, { reason, note }), { onSuccess: close })}>Cancel Follow-up</Button></>}>
            <div className="space-y-4">
                <FollowUpCard f={f} when />
                <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[13px] text-amber-800 dark:text-amber-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> This follow-up will be cancelled and its reminder will be stopped. {words.thing} and activity history will be retained.</p>
                <Picked autoFocus label="Cancellation Reason" value={reason} onChange={setReason} options={options.cancel_reasons} />
                <Field label="Note (Optional)" htmlFor="fu-note"><Textarea id="fu-note" rows={3} maxLength={MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (e.g., customer feedback, context, etc.)" /></Field>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

/* --------------------------------------------------------------- drawers -- */

export function FollowUpDrawer({ id }: { id: number }) {
    const words = useWords();
    const { tz, open, close, canEdit } = useContactPage();
    const { data: f, isError, error, refetch } = useFollowUp(id);
    const live = f && canEdit && (f.status === "scheduled" || f.status === "overdue");
    return (
        <Drawer title="Follow-up Details" subtitle={f ? <span className="flex items-center gap-3">Follow-up ID <b className="text-foreground">#{f.code}</b> <FollowUpPill status={f.status} /></span> : undefined} onClose={close}
            footer={<>
                <Button variant="outline" onClick={close}>Close</Button>
                {live ? <><Button variant="outline" onClick={() => open({ kind: "fu-reschedule", followUp: f })}>Reschedule</Button><Button onClick={() => open({ kind: "fu-complete", followUp: f })}>Mark as Complete</Button></> : null}
            </>}>
            {isError ? <LoadError message={contactError(error)} onRetry={() => refetch()} /> : !f ? <LoadingLines rows={5} /> : (
                <div className="space-y-4">
                    <Box>
                        <BoxTitle>{words.thing} Information</BoxTitle>
                        <Row label={`${words.thing} ID`}><button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => open({ kind: "details", id: f.contact.id })}>#{f.contact.code}</button></Row>
                        <Row label="Full Name">{f.contact.name}</Row>
                        <Row label="Email Address"><EmailLink email={f.contact.email} /></Row>
                        <Row label="Phone Number">{f.contact.phone ? <a className="text-primary hover:underline" href={`tel:${f.contact.phone.replace(/[^\d+]/g, "")}`}>{f.contact.phone}</a> : "—"}</Row>
                    </Box>
                    <Box>
                        <BoxTitle>Follow-up Details</BoxTitle>
                        <Row label="Scheduled Date">{fmtDate(f.scheduled_at, f.timezone)}</Row>
                        <Row label="Time">{fmtTime(f.scheduled_at, f.timezone)} {zoneName(f.timezone)}</Row>
                        <Row label="Channel"><ChannelText channel={f.channel} /></Row>
                        <Row label="Reminder">{reminderText(f.reminder_minutes)}</Row>
                        <Row label="Objective">{f.title}</Row>
                        {f.outcome ? <Row label="Outcome">{f.outcome}</Row> : null}
                        {f.cancel_reason ? <Row label="Cancelled because">{f.cancel_reason}</Row> : null}
                        {f.closing_note ? <Row label="Closing note">{f.closing_note}</Row> : null}
                    </Box>
                    <Box><BoxTitle>Notes</BoxTitle><p className="whitespace-pre-wrap break-words text-[13px]">{f.notes || <span className="text-muted-foreground">No notes.</span>}</p></Box>
                    <Box><BoxTitle>Activity Timeline</BoxTitle><Timeline events={f.timeline} tz={tz} /></Box>
                </div>
            )}
        </Drawer>
    );
}

const Tile = ({ label, value }: { label: string; value: ReactNode }) => <div className="rounded-lg border border-border p-3 text-center"><p className="text-xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>;

export function HistoryDrawer({ contactId }: { contactId: number }) {
    const { tz, open, close, canEdit } = useContactPage();
    const { data, isError, error, refetch } = useFollowUpHistory(contactId);
    const [tab, setTab] = useState<"history" | "timeline">("history");
    return (
        <Drawer title="Follow-up History" onClose={close}
            footer={<><Button variant="outline" onClick={close}>Close</Button>{canEdit && data ? <Button onClick={() => open({ kind: "schedule", contact: data.contact })}><CalendarPlus /> Schedule New Follow-up</Button> : null}</>}>
            {isError ? <LoadError message={contactError(error)} onRetry={() => refetch()} /> : !data ? <LoadingLines rows={5} /> : (
                <div className="space-y-4">
                    <ContactCard contact={data.contact} />
                    <div className="grid grid-cols-3 gap-3"><Tile label="Total Follow-ups" value={data.counts.total} /><Tile label="Completed" value={data.counts.completed} /><Tile label="Scheduled" value={data.counts.scheduled} /></div>
                    <Segments label="Show" value={tab} onChange={setTab} options={[{ value: "history", label: "History" }, { value: "timeline", label: "Activity Timeline" }]} />
                    {tab === "timeline" ? <Timeline events={data.timeline} tz={tz} /> : !data.follow_ups.length ? <Empty title="No follow-ups yet" /> : (
                        <ol className="space-y-3">
                            {data.follow_ups.map((f) => {
                                const detail = f.outcome ?? f.cancel_reason;
                                return (
                                    <li key={f.id} className="rounded-lg border border-border p-3 text-[13px]">
                                        <p className="text-xs text-muted-foreground">{fmtDateTime(f.scheduled_at, tz)}</p>
                                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 break-words font-semibold">{f.title}</p><FollowUpPill status={f.status} /></div>
                                        <p className="mt-1 text-muted-foreground"><button type="button" className="font-medium text-primary hover:underline" onClick={() => open({ kind: "fu-details", id: f.id })}>#{f.code}</button> · {CHANNEL_LABEL[f.channel]}{detail ? ` · ${detail}` : ""}</p>
                                        {f.closing_note ?? f.notes ? <p className="mt-1 whitespace-pre-wrap break-words">{f.closing_note ?? f.notes}</p> : null}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </div>
            )}
        </Drawer>
    );
}

export const FollowUpNotes = ({ f }: { f: FollowUp }) => <NotesDrawer followUp of={{ kind: "follow-up", id: f.id }} card={<FollowUpCard f={f} when />} />;
