"use client";

import { useState } from "react";
import type { ExportRequest } from "./contact-content";
import { FollowUpCalendar } from "./follow-up-calendar";
import { ClosedList, OverdueList } from "./follow-up-lists";
import { useOverdueFollowUps } from "@/hooks/use-contacts";
import { Segments } from "./ui";

type Tab = "calendar" | "overdue" | "history";

export function FollowUpView({ onExportChange }: { onExportChange: (e: ExportRequest) => void }) {
    const [tab, setTab] = useState<Tab>("calendar");
    const { data } = useOverdueFollowUps({ page: 1, limit: 10 });
    const late = data?.data.summary.count ?? 0;
    return (
        <>
            <div className="mb-4">
                <Segments
                    label="Follow-ups" value={tab} onChange={setTab}
                    options={[
                        { value: "calendar", label: "Calendar" },
                        { value: "overdue", label: <>Overdue Follow-ups{late ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{late}</span> : null}</> },
                        { value: "history", label: "History" },
                    ]}
                />
            </div>
            {tab === "calendar" ? <FollowUpCalendar onExportChange={onExportChange} onOverdue={() => setTab("overdue")} /> : tab === "overdue" ? <OverdueList onExportChange={onExportChange} /> : <ClosedList onExportChange={onExportChange} />}
        </>
    );
}
