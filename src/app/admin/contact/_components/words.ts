import { useInbox, type Inbox } from "@/hooks/use-contacts";

/** What the inbox calls its things: website contact messages, or leads from the mobile app. */
const WORDS = {
    contact: {
        title: "Contact", subtitle: "Manage contact form submissions", section: "Contact Messages", total: "Total Messages", plural: "messages",
        search: "Search name, email or message…", followUpSearch: "Search contact name, email or message…",
        column: "Message", noneOpen: "No open messages", noMatch: "No messages match these filters",
        hidden: (n: number) => `${n === 1 ? "The only message is" : `All ${n} messages are`} archived or marked as spam.`,
        none: "No contact messages yet", noneHint: "Messages sent from the contact form on your website appear here.",
        thing: "Contact", source: "Website Contact Form", about: "Message", deleteTitle: "Delete Contact Message?",
        archiveText: "This contact will be removed from the active inbox. Message history will be retained and can be restored from Archived.",
        deleteText: "This will permanently delete the contact submission, subject to retention requirements. This action cannot be undone.",
        received: (name: string): [string, string] => ["Message received", `Contact form message received from ${name}.`],
    },
    lead: {
        title: "Lead Management", subtitle: "Event enquiries sent from the mobile app", section: "Leads", total: "Total Leads", plural: "leads",
        search: "Search name, email, category or location…", followUpSearch: "Search lead name, email, category or location…",
        column: "Event", noneOpen: "No open leads", noMatch: "No leads match these filters",
        hidden: (n: number) => `${n === 1 ? "The only lead is" : `All ${n} leads are`} archived or marked as spam.`,
        none: "No leads yet", noneHint: "Enquiries sent from the enquiry form in the mobile app appear here.",
        thing: "Lead", source: "Mobile App Enquiry Form", about: "Event Details", deleteTitle: "Delete Lead?",
        archiveText: "This lead will be removed from the active list. Its history will be retained and can be restored from Archived.",
        deleteText: "This will permanently delete the lead, subject to retention requirements. This action cannot be undone.",
        received: (name: string): [string, string] => ["Enquiry received", `Enquiry form received from ${name}.`],
    },
} satisfies Record<Inbox["kind"], unknown>;

export const useWords = () => WORDS[useInbox().kind];
