"use client";

import { ReactNode, useRef, useState } from "react";
import { Info, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DeleteDialog } from "@/components/common/delete-dialog";
import { ContactRow, contactError, contactWrites, ReplyOptions, useContactWrite, useReplyOptions } from "@/hooks/use-contacts";
import { EmailEditor } from "./email-editor";
import { Tick } from "./message-modals";
import { useContactPage } from "./page-context";
import { FormError, LoadError, LoadingLines, Popup } from "./ui";
import { useWords } from "./words";

const MAX_FILES = 5;
const MAX_TOTAL = 7 * 1024 * 1024;
const NO_TEMPLATE = "none";

const Line = ({ label, required, htmlFor, children }: { label: string; required?: boolean; htmlFor?: string; children: ReactNode }) => (
    <div className="grid items-center gap-1.5 sm:grid-cols-[130px_minmax(0,1fr)]">
        <label htmlFor={htmlFor} className="text-[13px] font-medium">{label}{required ? <span className="text-destructive"> *</span> : null}</label>
        {children}
    </div>
);

export function ReplyPopup({ contact }: { contact: ContactRow }) {
    const { close } = useContactPage();
    const options = useReplyOptions(contact.id);
    if (options.data) return <ReplyForm contact={contact} options={options.data} />;
    return (
        <Popup title="Reply via Email" onClose={close} className="max-w-[720px]" footer={<Button variant="outline" onClick={close}>Cancel</Button>}>
            {options.isError ? <LoadError message={contactError(options.error)} onRetry={() => options.refetch()} /> : <LoadingLines rows={5} />}
        </Popup>
    );
}

function ReplyForm({ contact, options }: { contact: ContactRow; options: ReplyOptions }) {
    const words = useWords();
    const { close } = useContactPage();
    const write = useContactWrite();
    const first = options.templates.find((t) => t.is_default);
    const [from, setFrom] = useState(options.senders[0]?.id ?? "");
    const [subject, setSubject] = useState(options.subject);
    const [template, setTemplate] = useState(first ? String(first.id) : NO_TEMPLATE);
    const [body, setBody] = useState(first?.body ?? "");
    const [edited, setEdited] = useState(false);
    const [files, setFiles] = useState<File[]>([]);
    const [awaiting, setAwaiting] = useState(true);
    const [full, setFull] = useState(false);
    const [fileError, setFileError] = useState("");
    /** Asked before typed text is lost: closing, or another template. */
    const [losing, setLosing] = useState<{ template?: string } | null>(null);
    const picker = useRef<HTMLInputElement>(null);
    const sender = options.senders.find((s) => s.id === from);

    const applyTemplate = (id: string) => {
        setTemplate(id);
        setBody(options.templates.find((t) => String(t.id) === id)?.body ?? "");
        setEdited(false);
    };
    const leave = () => { if (write.isPending) return; if (edited || files.length) setLosing({}); else close(); };
    const addFiles = (list: FileList | null) => {
        const next = [...files, ...(list ?? [])];
        const problem = next.length > MAX_FILES ? `At most ${MAX_FILES} files.` : next.reduce((n, f) => n + f.size, 0) > MAX_TOTAL ? "The files are too large together (at most 7 MB)." : "";
        setFileError(problem);
        if (!problem) setFiles(next);
        if (picker.current) picker.current.value = "";
    };
    const empty = !body.replace(/<(?!img)[^>]*>|&nbsp;|\s/gi, "");
    const send = () => {
        const form = new FormData();
        for (const [k, v] of Object.entries({ from, subject, body, set_awaiting: String(awaiting) })) form.append(k, v);
        files.forEach((f) => form.append("files", f));
        write.mutate(contactWrites.reply(contact.id, form), { onSuccess: close });
    };

    return (
        <>
            <Popup
                title="Reply via Email" onClose={leave} className={full ? "h-[96dvh] max-h-[96dvh] w-full max-w-[1200px]" : "max-w-[720px]"}
                subtitle={<>{words.thing} ID: <b className="text-foreground">#{contact.code}</b><span className="mx-2 text-border">|</span>Name: <b className="text-foreground">{contact.name}</b></>}
                footer={<>
                    <p className="mr-auto text-xs text-muted-foreground">A copy will be recorded in communication history.</p>
                    <Button variant="outline" onClick={leave} disabled={write.isPending}>Cancel</Button>
                    <Button onClick={send} disabled={!from || !subject.trim() || empty} isLoading={write.isPending}>{write.isPending ? "Sending…" : "Send Email"}</Button>
                </>}
            >
                <div className="space-y-3">
                    <FormError message={options.not_set_up ?? undefined} />
                    <Line label="To" required htmlFor="reply-to"><Input id="reply-to" value={options.to} readOnly className="bg-muted/50" /></Line>
                    <Line label="From" required>
                        <Select value={from} onValueChange={setFrom} disabled={!options.senders.length}>
                            <SelectTrigger aria-label="From"><SelectValue placeholder="No sender set up" /></SelectTrigger>
                            <SelectContent>{options.senders.map((s) => <SelectItem key={s.id} value={s.id}>{s.email}</SelectItem>)}</SelectContent>
                        </Select>
                    </Line>
                    {sender ? (
                        <p className="flex items-start gap-2 rounded-lg bg-blue-500/10 px-3 py-2.5 text-[13px] text-blue-700 dark:text-blue-300">
                            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                            <span>This is a one-way email. A line at its end asks the customer not to reply and to use the contact form instead.{sender.no_reply ? " You will not receive an answer by email." : ` An answer would still go to ${sender.email}.`}</span>
                        </p>
                    ) : null}
                    <Line label="Subject" required htmlFor="reply-subject"><Input id="reply-subject" data-autofocus maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} /></Line>
                    <Line label="Select Template">
                        <Select value={template} onValueChange={(id: string) => { if (id !== template) { if (edited) setLosing({ template: id }); else applyTemplate(id); } }}>
                            <SelectTrigger aria-label="Select Template"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value={NO_TEMPLATE}>No template</SelectItem>
                                {options.templates.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </Line>
                    <EmailEditor start={body} startKey={template} onChange={(html) => { setBody(html); setEdited(true); }} full={full} onFull={setFull} />
                    <div className="flex flex-wrap items-center gap-2">
                        <input ref={picker} type="file" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx" onChange={(e) => addFiles(e.target.files)} />
                        <Button variant="outline" onClick={() => picker.current?.click()}><Paperclip /> Attach File</Button>
                        {files.length ? files.map((f, i) => (
                            <span key={`${f.name}-${i}`} className="inline-flex max-w-full items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs">
                                <span className="truncate">{f.name}</span>
                                <button type="button" aria-label={`Remove ${f.name}`} className="rounded p-0.5 hover:bg-background" onClick={() => setFiles(files.filter((_, n) => n !== i))}><X className="h-3.5 w-3.5" /></button>
                            </span>
                        )) : <span className="text-[13px] text-muted-foreground">No file selected</span>}
                    </div>
                    {fileError ? <p role="alert" className="text-[13px] text-destructive">{fileError}</p> : null}
                    <Tick id="reply-awaiting" checked={awaiting} onChange={setAwaiting}>Set status to Awaiting Reply</Tick>
                </div>
                <FormError message={write.isError ? contactError(write.error) : undefined} />
            </Popup>
            <DeleteDialog
                open={Boolean(losing)} onOpenChange={(open) => { if (!open) setLosing(null); }}
                title={losing?.template ? "Replace your text?" : "Discard this email?"}
                description={losing?.template ? "The template replaces what you wrote." : "It has not been sent. What you wrote will be lost."}
                confirmText={losing?.template ? "Replace" : "Discard"}
                onConfirm={() => { if (losing?.template) applyTemplate(losing.template); else close(); setLosing(null); }}
            />
        </>
    );
}
