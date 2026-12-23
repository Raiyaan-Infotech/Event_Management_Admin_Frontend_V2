"use client";

import { AlarmClock, CalendarClock, CalendarDays, CalendarPlus, CalendarRange, CheckCircle2, Eye, FileText, History, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { FollowUp } from "@/hooks/use-contacts";
import { useContactPage } from "./page-context";

/** `go`: the second half of the month card's menu (other views of the calendar). */
export function FollowUpMenu({ followUp: f, go, outline }: { followUp: FollowUp; go?: (to: "overdue" | "week" | "day") => void; outline?: boolean }) {
    const { open, canEdit } = useContactPage();
    // Completed and cancelled ones are history: they can be read and noted, not changed.
    const live = canEdit && (f.status === "scheduled" || f.status === "overdue");
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant={outline ? "outline" : "ghost"} size="icon" className="h-8 w-8" aria-label={`Actions for follow-up ${f.code}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent className={go ? "w-[310px]" : "w-52"}>
                <DropdownMenuItem onClick={() => open({ kind: "fu-details", id: f.id })}><Eye /> View Details</DropdownMenuItem>
                {live ? <>
                    <DropdownMenuItem onClick={() => open({ kind: "fu-edit", followUp: f })}><Pencil /> Edit Follow-up</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => open({ kind: "fu-reschedule", followUp: f })}><CalendarClock /> Reschedule</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => open({ kind: "fu-complete", followUp: f })}><CheckCircle2 /> Mark as Complete</DropdownMenuItem>
                </> : null}
                {canEdit ? <DropdownMenuItem onClick={() => open({ kind: "fu-notes", followUp: f })}><FileText /> Add Internal Note</DropdownMenuItem> : null}
                {live ? <DropdownMenuItem className="text-destructive" onClick={() => open({ kind: "fu-cancel", followUp: f })}><Trash2 /> Cancel Follow-up</DropdownMenuItem> : null}
                {go ? <>
                    <DropdownMenuSeparator />
                    {canEdit ? <DropdownMenuItem onClick={() => open({ kind: "schedule", contact: f.contact })}><CalendarPlus /> Schedule New Follow-up</DropdownMenuItem> : null}
                    <DropdownMenuItem onClick={() => open({ kind: "fu-history", contactId: f.contact.id })}><History /> <span className="text-left">Follow-up History &amp; Activity Timeline</span></DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go("overdue")}><AlarmClock /> Overdue Follow-ups List</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go("week")}><CalendarRange /> Weekly Calendar View</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => go("day")}><CalendarDays /> Daily Calendar View</DropdownMenuItem>
                </> : null}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
