"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";
import { useOnline } from "@/hooks/use-online";
import { contactError } from "@/hooks/use-contacts";
import { checkConnection, useSupportList, type SupportRow } from "@/hooks/use-organizer-support";
import { Button } from "@/components/ui/button";
import { SearchBox } from "@/app/admin/contact/_components/message-list";
import { Empty, LoadError, LoadingLines, Segments } from "@/app/admin/contact/_components/ui";
import { Conversation } from "./conversation";
import { listTime, OrganizerAvatar } from "./parts";

const PATH = "/admin/organizer-support";

/** What is left of the screen below the box, so the message box is reached without scrolling the page. Measured again when `above` changes: on a phone the heading goes away in a chat. */
function useFitHeight(above: boolean) {
    const ref = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState<number>();
    useEffect(() => {
        const fit = () => {
            const top = ref.current ? ref.current.getBoundingClientRect().top + window.scrollY : 0;
            setHeight(Math.max(420, Math.floor(window.innerHeight - top - 16)));
        };
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, [above]);
    return [ref, height] as const;
}

function OrganizerRow({ row, selected, onPick }: { row: SupportRow; selected: boolean; onPick: () => void }) {
    const waiting = row.unread > 0;
    return (
        <button
            type="button" onClick={onPick} aria-current={selected ? "true" : undefined}
            className={cn("flex w-full items-center gap-3 border-b border-border/60 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
                selected ? "bg-primary/10" : "hover:bg-muted/50")}
        >
            <span className="relative shrink-0">
                <OrganizerAvatar name={row.name} photo={row.photo} className="h-10 w-10" />
                {row.online ? <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500"><span className="sr-only">Online</span></span> : null}
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold">{row.name}</span>
                    {row.last_message_at ? <span className={cn("shrink-0 text-xs", waiting ? "font-semibold text-foreground" : "text-muted-foreground")}>{listTime(row.last_message_at)}</span> : null}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{row.email ?? row.mobile ?? "No email or mobile number"}</span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className={cn("truncate text-[13px]", waiting ? "font-medium text-foreground" : "text-muted-foreground")}>
                        {row.last_message ? `${row.last_message_mine ? "Team: " : ""}${row.last_message}` : "No messages yet"}
                    </span>
                    {row.status === "resolved" ? <span className="ml-auto shrink-0 text-xs font-medium text-emerald-700 dark:text-emerald-300">Resolved</span> : null}
                    {waiting ? <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground"><span className="sr-only">Unread messages: </span>{row.unread > 99 ? "99+" : row.unread}</span> : null}
                </span>
            </span>
        </button>
    );
}

export default function OrganizerSupportContent() {
    const [tab, setTab] = useState<"all" | "unread">("all");
    const [typed, setTyped] = useState("");
    const search = useDebounce(typed.trim(), 300);
    /** Text not sent yet, kept while staff look at another conversation. */
    const drafts = useRef(new Map<number, string>());

    // In the address: a reload keeps the conversation, and Back on a phone returns to the list.
    const selected = Number(useSearchParams().get("organizer")) || null;
    const [boxRef, height] = useFitHeight(!selected);
    const online = useOnline();
    const pick = (id: number | null) => {
        if (id !== selected) window.history.pushState(null, "", id ? `${PATH}?organizer=${id}` : PATH);
    };

    const list = useSupportList({ ...(search && { search }), ...(tab === "unread" && { unread: true as const }) });
    // A message that arrives between two pages can put one organizer on both.
    const rows = [...new Map((list.data?.pages ?? []).flatMap((p) => p.organizers).map((o) => [o.client_id, o])).values()];
    const waiting = list.data?.pages[0].unread_total;

    return (
        <div className="space-y-4">
            <div className={cn(selected && "hidden lg:block")}>
                <h1 className="text-2xl font-bold sm:text-3xl">Organizer Support</h1>
                <p className="mt-1 text-muted-foreground">Chat with the organizers who use Event Studio. They see your replies as &ldquo;EventInvit Support Team&rdquo;.</p>
            </div>

            <div ref={boxRef} style={{ height }} className="min-h-[420px]">
                {online ? null : (
                    <div className="grid h-full place-items-center rounded-xl border border-border bg-card px-4">
                        <LoadError message="You’re offline. Please check your internet connection and try again." onRetry={checkConnection} />
                    </div>
                )}
                {/* Hidden, not removed, without internet: a reply being written is still there afterwards. */}
                <div className={cn("grid h-full gap-4 lg:grid-cols-[340px_minmax(0,1fr)]", !online && "hidden")}>
                <section aria-label="Organizers" className={cn("min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card", selected ? "hidden lg:flex" : "flex")}>
                    <div className="flex flex-col gap-2.5 border-b border-border p-3">
                        <div className="flex"><SearchBox value={typed} onChange={setTyped} placeholder="Search name, email or mobile" /></div>
                        <Segments
                            label="Show" value={tab} onChange={setTab}
                            options={[{ value: "all", label: "All" }, { value: "unread", label: `Unread${waiting ? ` (${waiting})` : ""}` }]}
                        />
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        {!list.data ? (list.isError
                            ? <LoadError message={contactError(list.error)} onRetry={() => list.refetch()} />
                            : <div className="p-3"><LoadingLines rows={6} /></div>)
                            : !rows.length ? (search
                                ? <Empty title="No organizers match" action={<Button variant="outline" size="sm" onClick={() => setTyped("")}>Clear search</Button>} />
                                : tab === "unread" ? <Empty title="No unread messages" /> : <Empty title="No organizers yet" />)
                                : (
                                    <>
                                        {rows.map((r) => <OrganizerRow key={r.client_id} row={r} selected={r.client_id === selected} onPick={() => pick(r.client_id)} />)}
                                        {list.hasNextPage ? <div className="p-3"><Button variant="outline" size="sm" className="w-full" isLoading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Show more</Button></div> : null}
                                    </>
                                )}
                    </div>
                </section>

                <section aria-label="Conversation" className={cn("min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card", selected ? "flex" : "hidden lg:flex")}>
                    {selected
                        ? <Conversation key={selected} clientId={selected} drafts={drafts.current} onBack={() => pick(null)} />
                        : (
                            <div className="m-auto flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
                                <MessageCircle className="h-8 w-8" aria-hidden />
                                <p className="text-sm">Choose an organizer to read or start a conversation.</p>
                            </div>
                        )}
                </section>
                </div>
            </div>
        </div>
    );
}
