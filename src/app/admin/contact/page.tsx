import type { Metadata } from "next";
import { Suspense } from "react";
import ContactContent from "./_components/contact-content";

export const metadata: Metadata = { title: "Contact Messages" };

export default function ContactPage() {
    return <Suspense><ContactContent /></Suspense>;
}
