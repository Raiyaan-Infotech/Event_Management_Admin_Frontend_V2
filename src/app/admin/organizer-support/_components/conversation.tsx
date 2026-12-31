"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Check, CheckCheck, CheckCircle2, ImagePlus, Send, X } from "lucide-react";
import { cn, resolveMediaUrl } from "@/lib/utils";
import { contactError } from "@/hooks/use-contacts";
import { usePermissionCheck } from "@/hooks/use-permission";
import { useRefreshSupportCounts, useSendSupportMessage, useSupportMessages, type SupportMessage } from "@/hooks/use-organizer-support";
import { useLeaveGuard } from "@/components/common/use-leave-guard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Empty, LoadError, LoadingLines } from "@/app/admin/contact/_components/ui";
import { EndChat } from "./end-chat";
import { DayPill, dayStart, OnlineLabel, OrganizerAvatar, timeOf } from "./parts";

const MAX_TEXT = 2000;
/** The admin portal's host (Vercel) refuses a request over 4.5 MB. */
const MAX_PHOTO = 4 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** This close to the end counts as reading the newest message. */
const NEAR_END = 80;

export function Conversation({ clientId, drafts, onBack }: { clientId: number; drafts: Map<number, string>; onBack: () => void }) {
    const query = useSupportMessages(clientId);
    const refreshCounts = useRefreshSupportCounts();
    const canReply = usePermissionCheck().hasPermission("organizer_support.edit");
    const messages = [...(query.data?.pages ?? [])].reverse().flatMap((p) => p.messages);
    const { organizer, request } = query.data?.pages[0] ?? {};
    const oldest = messages[0]?.id;
    const newest = messages.at(-1);

    const box = useRef<HTMLDivElement>(null);
    const atEnd = useRef(true);
    const heightBefore = useRef<number | null>(null);
    const toEnd = () => { if (box.current) box.current.scrollTop = box.current.scrollHeight; };

    // Opened, or a new message: stay at the end, unless somebody is reading further up.
    const newestId = newest?.id, newestMine = newest?.mine;
    useLayoutEffect(() => { if (atEnd.current || newestMine) toEnd(); }, [newestId, newestMine]);
    // Older messages were put on top: keep the ones on the screen where they are.
    useLayoutEffect(() => {
        if (heightBefore.current !== null && box.current) box.current.scrollTop += box.current.scrollHeight - heightBefore.current;
        heightBefore.current = null;
    }, [oldest]);
    // The server marked them as opened.
    useEffect(() => { if (newestId && !newestMine) refreshCounts(); }, [newestId]); // eslint-disable-line react-hooks/exhaustive-deps

    const showEarlier = () => { heightBefore.current = box.current?.scrollHeight ?? null; query.fetchNextPage(); };
    const back = <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" aria-label="Back to organizers" onClick={onBack}><ArrowLeft /></Button>;

    if (!organizer) {
        return (
            <>
                <header className="flex border-b border-border px-2 py-2 lg:hidden">{back}</header>
                {query.isError ? <div className="m-auto"><LoadError message={contactError(query.error)} onRetry={() => query.refetch()} /></div> : <div className="p-4"><LoadingLines rows={5} /></div>}
            </>
        );
    }

    return (
        <>
            <header className="flex items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4">
                {back}
                <OrganizerAvatar name={organizer.name} photo={organizer.photo} className="h-10 w-10" />
                <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[15px] font-bold">{organizer.name}{organizer.company_name ? <span className="font-normal text-muted-foreground"> · {organizer.company_name}</span> : null}</h2>
                    <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                        {organizer.online === undefined ? null : <OnlineLabel online={organizer.online} />}
                        {organizer.email ? <span className="break-all">{organizer.email}</span> : null}
                        {organizer.mobile ? <span className="whitespace-nowrap">{organizer.mobile}</span> : null}
                        {organizer.email || organizer.mobile ? null : "No email or mobile number"}
                    </p>
                </div>
                {organizer.is_active ? null : <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">Inactive</span>}
                {canReply && request?.status === "open" && messages.length ? <EndChat clientId={clientId} name={organizer.name} /> : null}
            </header>

            {/* Loaded before, but the server cannot be reached now. */}
            {query.isError ? <p role="status" className="flex items-center gap-2 border-b border-border bg-destructive/10 px-4 py-2 text-[13px]"><AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden /> New messages could not be loaded. Trying again.</p> : null}

            <div
                ref={box} role="log" aria-label={`Messages with ${organizer.name}`} tabIndex={0}
                onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END; }}
                className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto bg-muted/20 px-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 sm:px-4"
            >
                {query.hasNextPage ? <Button variant="outline" size="sm" className="shrink-0 self-center" isLoading={query.isFetchingNextPage} onClick={showEarlier}>Show earlier messages</Button> : null}
                {!messages.length ? <div className="m-auto"><Empty title="No messages yet" hint={canReply ? `Write the first message to ${organizer.name}. It appears in their Event Studio app.` : undefined} /></div> : null}
                {messages.map((m, i) => (
                    <Fragment key={m.id}>
                        {!i || dayStart(messages[i - 1].created_at) !== dayStart(m.created_at) ? <DayPill iso={m.created_at} /> : null}
                        <Bubble m={m} name={organizer.name} photo={organizer.photo} onPicture={() => { if (atEnd.current) toEnd(); }} />
                    </Fragment>
                ))}
            </div>

            {request?.ended ? (
                <p role="status" className="flex items-center gap-2 border-t border-border bg-muted/50 px-4 py-2.5 text-[13px]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden />
                    <span>Resolved. {request.ended.by === "team" ? "The team" : organizer.name} ended this chat. A new message opens it again.</span>
                </p>
            ) : null}

            {canReply
                ? <Composer clientId={clientId} name={organizer.name} drafts={drafts} />
                : <p className="border-t border-border px-4 py-3 text-[13px] text-muted-foreground">Your role can read this conversation but not reply.</p>}
        </>
    );
}

function Bubble({ m, name, photo, onPicture }: { m: SupportMessage; name: string; photo: string | null; onPicture: () => void }) {
    const Tick = m.seen ? CheckCheck : Check;
    return (
        <div className={cn("flex items-end gap-2", m.mine && "flex-row-reverse")}>
            {m.mine ? null : <OrganizerAvatar name={name} photo={photo} className="h-7 w-7" />}
            <div className={cn("max-w-[80%] rounded-lg px-3 py-2 sm:max-w-[70%]", m.mine ? "rounded-br-sm bg-primary/15" : "rounded-bl-sm border border-border bg-card")}>
                {m.mine && m.staff_name ? <p className="mb-0.5 text-[11px] font-semibold text-muted-foreground">{m.staff_name}</p> : null}
                {m.photo ? (
                    <a href={resolveMediaUrl(m.photo)} target="_blank" rel="noreferrer" className="mb-1 block">
                        <img src={resolveMediaUrl(m.photo)} alt={`Picture from ${m.mine ? "the team" : name}`} onLoad={onPicture} className="max-h-60 max-w-full rounded-md object-contain" />
                    </a>
                ) : null}
                {m.body ? <p className="whitespace-pre-line text-[13px] leading-relaxed [overflow-wrap:anywhere]">{m.body}</p> : null}
                <p className={cn("mt-1 flex items-center gap-1 text-[11px] text-muted-foreground", m.mine && "justify-end")}>
                    {timeOf(m.created_at)}
                    {m.mine ? <><Tick className="h-3.5 w-3.5" aria-hidden /><span className="sr-only">{m.seen ? "Seen" : "Sent"}</span></> : null}
                </p>
            </div>
        </div>
    );
}

function Composer({ clientId, name, drafts }: { clientId: number; name: string; drafts: Map<number, string> }) {
    const send = useSendSupportMessage(clientId);
    const [text, setText] = useState(() => drafts.get(clientId) ?? "");
    const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
    const [problem, setProblem] = useState<string | null>(null);
    const input = useRef<HTMLInputElement>(null);
    /** Belongs to exactly this text and photo: trying again after a lost answer saves nothing twice. */
    const attempt = useRef<{ text: string; file: File | null; key: string } | null>(null);
    const body = text.trim();
    const { popup } = useLeaveGuard({ dirty: !!body || !!photo, message: `Your message to ${name} is not sent yet.` });

    const photoUrl = photo?.url;
    useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

    const write = (value: string) => { setText(value); drafts.set(clientId, value); setProblem(null); };
    const choose = (file: File | undefined) => {
        if (!file) return;
        if (!PHOTO_TYPES.includes(file.type)) { setProblem("Please choose a JPG, PNG or WEBP picture."); return; }
        if (file.size > MAX_PHOTO) { setProblem("Please choose a picture under 4 MB."); return; }
        setProblem(null);
        setPhoto({ file, url: URL.createObjectURL(file) });
    };
    const submit = () => {
        if ((!body && !photo) || send.isPending) return;
        const file = photo?.file ?? null;
        if (attempt.current?.text !== body || attempt.current.file !== file) attempt.current = { text: body, file, key: crypto.randomUUID() };
        setProblem(null);
        send.mutate({ body, photo: file, key: attempt.current.key }, {
            onSuccess: () => { attempt.current = null; write(""); setPhoto(null); },
            onError: (error) => setProblem(`Not sent. ${contactError(error)}`),
        });
    };

    return (
        <div className="flex flex-col gap-2 border-t border-border p-3">
            {problem ? <p role="alert" className="flex items-center gap-2 text-[13px] text-foreground"><AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden /> {problem}</p> : null}
            {photo ? (
                <div className="relative w-fit">
                    <img src={photo.url} alt="Picture to send" className="h-20 rounded-md object-cover" />
                    <button type="button" aria-label="Remove picture" disabled={send.isPending} onClick={() => setPhoto(null)} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-foreground text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="h-3.5 w-3.5" aria-hidden /></button>
                </div>
            ) : null}
            <div className="flex items-end gap-2">
                <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} className="hidden" aria-label="Picture" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
                <Button variant="outline" size="icon" className="shrink-0" aria-label="Add a picture" disabled={send.isPending} onClick={() => input.current?.click()}><ImagePlus /></Button>
                <Textarea
                    value={text} rows={1} maxLength={MAX_TEXT} readOnly={send.isPending} aria-label={`Message to ${name}`} placeholder="Write a reply"
                    className="max-h-36 min-h-9 flex-1 resize-none py-2 text-[13px] [field-sizing:content]"
                    onChange={(e) => write(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
                />
                <Button size="icon" className="shrink-0" aria-label="Send" disabled={!body && !photo} isLoading={send.isPending} onClick={submit}>{send.isPending ? null : <Send />}</Button>
            </div>
            {popup}
        </div>
    );
}
