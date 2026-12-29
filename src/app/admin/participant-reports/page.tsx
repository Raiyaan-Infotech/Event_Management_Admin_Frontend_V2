import type { Metadata } from "next";
import ReportsContent from "./_components/reports-content";

export const metadata: Metadata = { title: "Participant Reports" };

export default function ParticipantReportsPage() {
    return <ReportsContent />;
}
