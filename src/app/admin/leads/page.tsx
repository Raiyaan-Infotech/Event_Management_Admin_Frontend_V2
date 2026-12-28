import type { Metadata } from "next";
import { Suspense } from "react";
import LeadsContent from "./_components/leads-content";

export const metadata: Metadata = { title: "Lead Management" };

export default function LeadsPage() {
    return <Suspense><LeadsContent /></Suspense>;
}
