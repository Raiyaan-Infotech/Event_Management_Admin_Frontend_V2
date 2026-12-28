"use client";

import { ReactNode, useState } from "react";
import { Archive, Info, Lock, Paperclip, Pin, ShieldAlert, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
    ContactReply, ContactRow, ContactStatus, contactError, contactWrites, NotesOf, useContact, useContactWrite, useNotes,
} from "@/hooks/use-contacts";
import { fmtDate, fmtDateTime, fmtTime, shortDay } from "./format";
import { useContactPage } from "./page-context";
import { Box, BoxTitle, CONTACT_STATUS, ContactCard, Drawer, EmailLink, Empty, Field, FormError, LoadError, LoadingLines, Popup, Row, sentText, StatusPill, Timeline } from "./ui";
import { useWords } from "./words";

const NOTE_MAX = 2000;
export const Tick = ({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) => (
    <div className="flex items-start gap-2.5 text-[13px]">
        <Checkbox id={id} checked={checked} onCheckedChange={onChange} />
        <label htmlFor={id} className="cursor-pointer leading-[18px]">{children}</label>
    </div>
);
export const Round = ({ children, className }: { children: ReactNode; className: string }) => <span className={cn("grid h-12 w-12 place-items-center rounded-full [&_svg]:h-6 [&_svg]:w-6", className)}>{children}</span>;

/* --------------------------------------------------------------- details -- */

const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

function SentEmail({ reply }: { reply: ContactReply }) {
    return (
        <details className="mt-1.5 rounded-lg border border-border">
            <summary className="cursor-pointer px-3 py-2 font-medium text-primary">View email</summary>
            <div className="border-t border-border px-3 py-2">
                <p className="text-xs text-muted-foreground">From {reply.from_email}</p>
                {/* Cleaned on the server (cleanHtml) before it was stored. */}
                <div className="mt-2 space-y-2 break-words [&_a]:text-primary [&_a]:underline [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: reply.body }} />
                {reply.attachments.map((a) => <p key={a.name} className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Paperclip className="h-3.5 w-3.5" aria-hidden />{a.name} ({size(a.size)})</p>)}
            </div>
        </details>
    );
}

export function DetailsDrawer({ id }: { id: number }) {
    const words = useWords();
    const { tz, open, close, canEdit } = useContactPage();
    const { data: c, isError, error, refetch } = useContact(id);
    return (
        <Drawer
            title={`${words.thing} Details`} onClose={close}
            footer={<><Button variant="outline" onClick={close}>Close</Button>{canEdit ? <Button disabled={!c?.email} onClick={() => c && open({ kind: "reply", contact: c })}>Reply</Button> : null}</>}
        >
            {isError ? <LoadError message={contactError(error)} onRetry={() => refetch()} /> : !c ? <LoadingLines rows={6} /> : (
                <div className="space-y-4">
                    <Box className="grid gap-3 text-[13px] sm:grid-cols-[1fr_1.5fr_1.1fr]">
                        <div><p className="text-xs text-muted-foreground">{words.thing} ID</p><p className="mt-1 font-semibold">#{c.code}</p></div>
                        <div><p className="text-xs text-muted-foreground">Status</p><StatusPill status={c.status} className="mt-1" /></div>
                        <div><p className="text-xs text-muted-foreground">Received On</p><p className="mt-1 font-semibold">{fmtDate(c.created_at, tz)}<br />{fmtTime(c.created_at, tz)}</p></div>
                    </Box>
                    <Box>
                        <BoxTitle>Sender Details</BoxTitle>
                        <Row label="Full Name">{c.name}</Row>
                        <Row label="Email Address"><EmailLink email={c.email} className="underline-offset-2" /></Row>
                        <Row label="Phone Number">{c.phone ? <a className="text-primary underline-offset-2 hover:underline" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a> : "—"}</Row>
                        <Row label="Source">{words.source}</Row>
                    </Box>
                    <Box>
                        <BoxTitle>{words.about}</BoxTitle>
                        {c.event_date ? <>
                            <Row label="Event Category">{c.event_category}</Row>
                            <Row label="Event Date">{shortDay(c.event_date)}</Row>
                            <Row label="Event Location">{c.event_location}</Row>
                        </> : <>
                            {c.subject ? <p className="mb-1 break-words text-[13px] font-semibold">{c.subject}</p> : null}
                            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground">{c.message}</p>
                        </>}
                    </Box>
                    <Box><Row label="Follow-up">{c.next_follow_up_at ? fmtDateTime(c.next_follow_up_at, tz) : "—"}</Row></Box>
                    <Box>
                        <BoxTitle>Activity Timeline</BoxTitle>
                        <Timeline events={c.timeline} tz={tz} extra={(e) => {
                            const reply = e.type === "reply_sent" ? c.replies.find((r) => r.id === e.details?.reply_id) : null;
                            return reply ? <SentEmail reply={reply} /> : null;
                        }} />
                    </Box>
                </div>
            )}
        </Drawer>
    );
}

/* ---------------------------------------------------------------- status -- */

export function StatusPopup({ contact }: { contact: ContactRow }) {
    const words = useWords();
    const [head, body] = sentText(contact);
    const { close } = useContactPage();
    const write = useContactWrite();
    const [status, setStatus] = useState<ContactStatus>(contact.status);
    const [note, setNote] = useState("");
    const [record, setRecord] = useState(true);
    const save = () => write.mutate(contactWrites.status(contact.id, { status, note, record }), { onSuccess: close });
    return (
        <Popup
            title={`Update ${words.thing} Status`} onClose={close}
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button onClick={save} disabled={status === contact.status} isLoading={write.isPending}>Update Status</Button></>}
        >
            <div className="space-y-4">
                <ContactCard contact={contact} />
                <Field label={words.about}><Box className="max-h-32 overflow-y-auto p-3 text-[13px]">{head ? <p className="break-words font-semibold">{head}</p> : null}<p className="whitespace-pre-wrap break-words text-muted-foreground">{body}</p></Box></Field>
                <div className="flex items-center gap-3 text-[13px] font-medium">Current Status <StatusPill status={contact.status} /></div>
                <Field label="Update Status" required>
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger aria-label="Update Status" data-autofocus><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {(Object.keys(CONTACT_STATUS) as ContactStatus[]).map((s) => (
                                <SelectItem key={s} value={s}><span className="inline-flex items-center gap-2"><span className={cn("h-2 w-2 rounded-full", CONTACT_STATUS[s].dot)} />{CONTACT_STATUS[s].label}</span></SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>
                <Field label="Reason / Internal Note (Optional)" htmlFor="status-note"><Textarea id="status-note" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a reason or an internal note..." /></Field>
                <Tick id="status-record" checked={record} onChange={setRecord}>Record status change in activity history</Tick>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

/* ----------------------------------------------------------------- notes -- */

/** Internal notes of a message, or of one follow-up. */
export function NotesDrawer({ of, card, followUp }: { of: NotesOf; card: ReactNode; followUp?: boolean }) {
    const { tz, close } = useContactPage();
    const notes = useNotes(of);
    const write = useContactWrite();
    const [note, setNote] = useState("");
    const [pinned, setPinned] = useState(false);
    const save = () => write.mutate(contactWrites.note(of, { note, is_pinned: pinned }), { onSuccess: () => { setNote(""); setPinned(false); } });
    return (
        <Drawer title="Internal Notes" onClose={close} footer={<Button variant="outline" onClick={close}>Close</Button>}>
            <div className="space-y-4">
                {card}
                <p className="flex items-center gap-2 rounded-lg bg-blue-500/10 px-3 py-2.5 text-[13px] font-medium text-blue-700 dark:text-blue-300"><Lock className="h-4 w-4 shrink-0" aria-hidden /> Visible to authorized staff only</p>
                <Field label="Note" required htmlFor="note-text"><Textarea id="note-text" data-autofocus rows={4} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write an internal note..." /></Field>
                <Tick id="note-pin" checked={pinned} onChange={setPinned}>{followUp ? "Pin note (keep this note at the top)" : "Pin note"}</Tick>
                <Button className="w-full" disabled={!note.trim()} isLoading={write.isPending} onClick={save}>Save Note</Button>
                <FormError message={write.isError ? contactError(write.error) : undefined} />
                <section>
                    <h3 className="mb-2 text-[14px] font-semibold">{followUp ? "Internal Note History" : "Internal Notes / Activity"}</h3>
                    {notes.isError ? <LoadError message={contactError(notes.error)} onRetry={() => notes.refetch()} /> : !notes.data ? <LoadingLines rows={2} /> : !notes.data.length ? <Empty title="No internal notes yet" /> : (
                        <ul className="space-y-2.5">
                            {notes.data.map((n) => (
                                <li key={n.id} className={cn("rounded-lg border border-border p-3 text-[13px]", n.is_pinned && "border-amber-500/40 bg-amber-500/5")}>
                                    {n.is_pinned ? <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"><Pin className="h-3.5 w-3.5" aria-hidden /> Pinned</p> : null}
                                    <p className="whitespace-pre-wrap break-words">{n.note}</p>
                                    <p className="mt-1.5 text-xs text-muted-foreground">{n.by ? `${n.by}, ` : ""}{fmtDateTime(n.created_at, tz)}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </Drawer>
    );
}
export const ContactNotes = ({ contact }: { contact: ContactRow }) => <NotesDrawer of={{ kind: "contact", id: contact.id }} card={<ContactCard contact={contact} aside={<StatusPill status={contact.status} />} />} />;

/* ------------------------------------------------- archive, spam, delete -- */

export function ArchivePopup({ contact }: { contact: ContactRow }) {
    const words = useWords();
    const { close } = useContactPage();
    const write = useContactWrite();
    const [reason, setReason] = useState("");
    return (
        <Popup
            center className="max-w-[460px]" title={`Archive ${words.thing}?`} onClose={close} icon={<Round className="bg-muted text-foreground"><Archive /></Round>}
            subtitle={<><span className="font-semibold text-foreground">#{contact.code} {contact.name}</span></>}
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button isLoading={write.isPending} onClick={() => write.mutate(contactWrites.archive(contact.id, reason), { onSuccess: close })}>Archive {words.thing}</Button></>}
        >
            <p className="mb-4 text-center text-[13px] text-muted-foreground">{words.archiveText}</p>
            <Field label="Archive Reason (Optional)" htmlFor="archive-reason"><Textarea id="archive-reason" data-autofocus rows={3} maxLength={NOTE_MAX} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={`Enter reason for archiving this ${words.thing.toLowerCase()}...`} /></Field>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

export function SpamPopup({ contact }: { contact: ContactRow }) {
    const { close, options } = useContactPage();
    const write = useContactWrite();
    const [reason, setReason] = useState(options.spam_reasons[0]);
    const [notes, setNotes] = useState("");
    return (
        <Popup
            center className="max-w-[460px]" title="Mark as Spam?" onClose={close} icon={<Round className="bg-orange-500/10 text-orange-600"><ShieldAlert /></Round>}
            subtitle="This enquiry will be moved to Spam and excluded from active follow-up."
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button className="bg-orange-600 text-white hover:bg-orange-700" isLoading={write.isPending} onClick={() => write.mutate(contactWrites.spam(contact.id, { reason, notes }), { onSuccess: close })}>Mark as Spam</Button></>}
        >
            <div className="space-y-4">
                <ContactCard contact={contact} />
                <Field label="Reason" required>
                    <Select value={reason} onValueChange={setReason}>
                        <SelectTrigger aria-label="Reason" data-autofocus><SelectValue /></SelectTrigger>
                        <SelectContent>{options.spam_reasons.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                    </Select>
                </Field>
                <Field label="Notes (Optional)" htmlFor="spam-notes"><Textarea id="spam-notes" rows={3} maxLength={NOTE_MAX} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add a note (e.g. received unrelated promotional content)..." /></Field>
                <p className="flex items-start gap-2 rounded-lg bg-blue-500/10 px-3 py-2.5 text-[13px] text-blue-700 dark:text-blue-300"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> The status can be restored from the Spam list if needed.</p>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}

export function DeletePopup({ contact }: { contact: ContactRow }) {
    const words = useWords();
    const { close } = useContactPage();
    const write = useContactWrite();
    const [typed, setTyped] = useState("");
    const sure = typed.trim() === "DELETE";
    const remove = () => { if (sure && !write.isPending) write.mutate(contactWrites.remove(contact.id), { onSuccess: close }); };
    return (
        <Popup
            center className="max-w-[460px]" title={words.deleteTitle} onClose={close} icon={<Round className="bg-red-500/10 text-red-600"><Trash2 /></Round>}
            footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button variant="destructive" disabled={!sure} isLoading={write.isPending} onClick={remove}>Delete {words.thing}</Button></>}
        >
            <div className="space-y-4">
                <ContactCard contact={contact} />
                <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-[13px] text-destructive">{words.deleteText}</p>
                <Field label="Type DELETE to confirm" htmlFor="delete-word"><Input id="delete-word" data-autofocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") remove(); }} placeholder="DELETE" /></Field>
            </div>
            <FormError message={write.isError ? contactError(write.error) : undefined} />
        </Popup>
    );
}
