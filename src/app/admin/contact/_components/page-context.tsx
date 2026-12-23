"use client";

import { createContext, useContext } from "react";
import type { ContactOptions, ContactRow, ContactCardInfo, FollowUp } from "@/hooks/use-contacts";

/** The one popup or drawer that is open. Opening another replaces it. */
export type Modal =
    | { kind: "details"; id: number }
    | { kind: "reply" | "status" | "notes" | "archive" | "spam" | "delete"; contact: ContactRow }
    | { kind: "schedule"; contact?: ContactCardInfo; day?: string }
    | { kind: "fu-details"; id: number }
    | { kind: "fu-edit" | "fu-reschedule" | "fu-complete" | "fu-cancel" | "fu-notes"; followUp: FollowUp }
    | { kind: "fu-history"; contactId: number };

export interface ContactPage {
    /** The portal's time zone. */
    tz: string;
    options: ContactOptions;
    canEdit: boolean;
    canDelete: boolean;
    open: (modal: Modal) => void;
    close: () => void;
}

export const ContactPageContext = createContext<ContactPage | null>(null);
export const useContactPage = () => {
    const page = useContext(ContactPageContext);
    if (!page) throw new Error("useContactPage is for the Contact page only");
    return page;
};
