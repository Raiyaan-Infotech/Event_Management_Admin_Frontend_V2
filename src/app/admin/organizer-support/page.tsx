import type { Metadata } from "next";
import { Suspense } from "react";
import OrganizerSupportContent from "./_components/organizer-support-content";

export const metadata: Metadata = { title: "Organizer Support" };

export default function OrganizerSupportPage() {
    return <Suspense><OrganizerSupportContent /></Suspense>;
}
