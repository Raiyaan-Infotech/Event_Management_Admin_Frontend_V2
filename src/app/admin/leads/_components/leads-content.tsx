"use client";

import { InboxContext, LEAD_INBOX } from "@/hooks/use-contacts";
import ContactContent from "../../contact/_components/contact-content";

/** Lead Management is the Contact page on the leads: same list, popups and follow-up calendar. */
export default function LeadsContent() {
    return <InboxContext.Provider value={LEAD_INBOX}><ContactContent /></InboxContext.Provider>;
}
