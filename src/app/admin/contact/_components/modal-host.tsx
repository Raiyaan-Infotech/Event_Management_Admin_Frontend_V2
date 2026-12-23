"use client";

import type { Modal } from "./page-context";
import { CancelPopup, CompletePopup, EditPopup, FollowUpDrawer, FollowUpNotes, HistoryDrawer, ReschedulePopup, SchedulePopup } from "./follow-up-modals";
import { ArchivePopup, ContactNotes, DeletePopup, DetailsDrawer, SpamPopup, StatusPopup } from "./message-modals";
import { ReplyPopup } from "./reply-popup";

export function ModalHost({ modal: m }: { modal: Modal }) {
    switch (m.kind) {
        case "details": return <DetailsDrawer key={m.id} id={m.id} />;
        case "reply": return <ReplyPopup contact={m.contact} />;
        case "status": return <StatusPopup contact={m.contact} />;
        case "notes": return <ContactNotes contact={m.contact} />;
        case "archive": return <ArchivePopup contact={m.contact} />;
        case "spam": return <SpamPopup contact={m.contact} />;
        case "delete": return <DeletePopup contact={m.contact} />;
        case "schedule": return <SchedulePopup contact={m.contact} day={m.day} />;
        case "fu-details": return <FollowUpDrawer key={m.id} id={m.id} />;
        case "fu-edit": return <EditPopup f={m.followUp} />;
        case "fu-reschedule": return <ReschedulePopup f={m.followUp} />;
        case "fu-complete": return <CompletePopup f={m.followUp} />;
        case "fu-cancel": return <CancelPopup f={m.followUp} />;
        case "fu-notes": return <FollowUpNotes f={m.followUp} />;
        case "fu-history": return <HistoryDrawer contactId={m.contactId} />;
    }
}
