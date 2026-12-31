import { cn, resolveMediaUrl } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? "").join("").toUpperCase() || "?";

/** From the server: used the client portal or an app in the last 3 minutes. */
export function OnlineLabel({ online }: { online: boolean }) {
    return (
        <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", online && "font-semibold text-emerald-700 dark:text-emerald-300")}>
            <span className={cn("h-2 w-2 shrink-0 rounded-full", online ? "bg-emerald-500" : "bg-muted-foreground/40")} aria-hidden /> {online ? "Online" : "Offline"}
        </span>
    );
}

export function OrganizerAvatar({ name, photo, className }: { name: string; photo: string | null; className?: string }) {
    return (
        <Avatar className={cn("bg-primary/10", className)}>
            {/* Under the picture, so it shows when there is none or it does not load. */}
            <AvatarFallback className="absolute inset-0 bg-transparent text-xs font-bold text-foreground">{initials(name)}</AvatarFallback>
            {photo ? <AvatarImage src={resolveMediaUrl(photo)} alt="" className="relative" /> : null}
        </Avatar>
    );
}

export const dayStart = (iso: string | number) => { const d = new Date(iso); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const isYesterday = (iso: string) => { const d = new Date(); d.setDate(d.getDate() - 1); return dayStart(iso) === dayStart(d.getTime()); };
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** The time today, "Yesterday", else the date. */
export function listTime(iso: string) {
    if (dayStart(iso) === dayStart(Date.now())) return timeOf(iso);
    if (isYesterday(iso)) return "Yesterday";
    const sameYear = new Date(iso).getFullYear() === new Date().getFullYear();
    return new Date(iso).toLocaleDateString(undefined, { day: "2-digit", month: "short", ...(!sameYear && { year: "numeric" }) });
}

/** Between two days of a conversation. */
export function DayPill({ iso }: { iso: string }) {
    const full = new Date(iso).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
    const word = dayStart(iso) === dayStart(Date.now()) ? "Today, " : isYesterday(iso) ? "Yesterday, " : "";
    return <div className="flex justify-center py-1"><span className="rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold text-muted-foreground">{word}{full}</span></div>;
}
