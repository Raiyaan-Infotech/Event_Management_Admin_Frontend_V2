import { createContext, useContext, useEffect } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { toast } from '@/lib/toast';

/**
 * Contact Messages (2026-12-23): messages from the public website's contact form and their
 * follow-ups. Admin -> Communication -> Contact Messages.
 *
 * Backend: `/contact-messages` and `/contact-follow-ups` (contactMessage.service.js,
 * contactFollowUp.service.js, contactReply.service.js). Times come in UTC; the page shows them
 * in the portal's time zone (`options.timezone`).
 *
 * Lead Management (2026-12-28) is the same inbox on other addresses: its page puts LEAD_INBOX in
 * InboxContext and everything here, and every component of the Contact page, works on leads.
 */

/* ------------------------------------------------------------------ types -- */

export type ContactStatus = 'new' | 'in_progress' | 'awaiting_reply' | 'resolved' | 'archived' | 'spam';
export type FollowUpStatus = 'scheduled' | 'overdue' | 'completed' | 'cancelled';
export type Channel = 'email' | 'phone';

export interface ContactRow {
    id: number;
    code: string;
    name: string;
    /** Null only for a lead whose app account has no email address. */
    email: string | null;
    phone: string | null;
    /** Contact Messages only. */
    subject?: string | null;
    message?: string;
    /** Leads only; the date is a day, "2027-02-14". */
    event_category?: string;
    event_date?: string;
    event_location?: string;
    status: ContactStatus;
    created_at: string;
    next_follow_up_at: string | null;
}

export interface TimelineEvent {
    id: number;
    type: string;
    details: Record<string, any> | null;
    follow_up: { id: number; code: string } | null;
    by: string | null;
    created_at: string;
}

export interface ContactReply {
    id: number;
    to_email: string;
    from_email: string;
    subject: string;
    /** Cleaned HTML (server). */
    body: string;
    attachments: { name: string; size: number }[];
    created_at: string;
}

export interface ContactDetails extends ContactRow { timeline: TimelineEvent[]; replies: ContactReply[] }
export interface ContactStats { total: number; new: number; in_progress: number; awaiting_reply: number; resolved: number; archived_spam: number }
export interface ContactOptions {
    timezone: string;
    spam_reasons: string[];
    channels: Channel[];
    reminders: number[];
    outcomes: string[];
    cancel_reasons: string[];
}
export interface InternalNote { id: number; note: string; is_pinned: boolean; follow_up_id: number | null; by: string | null; created_at: string }
export type ContactCardInfo = Pick<ContactRow, 'id' | 'code' | 'name' | 'email' | 'phone'>;

export interface FollowUp {
    id: number;
    code: string;
    title: string;
    channel: Channel;
    scheduled_at: string;
    timezone: string;
    reminder_minutes: number;
    notes: string | null;
    status: FollowUpStatus;
    outcome: string | null;
    cancel_reason: string | null;
    closing_note: string | null;
    closed_at: string | null;
    contact: ContactCardInfo;
}
export interface FollowUpDetails extends FollowUp { timeline: TimelineEvent[] }
export interface Late { days: number; minutes: number }
export interface FollowUpHistory {
    contact: ContactCardInfo;
    counts: { total: number; completed: number; scheduled: number };
    follow_ups: Omit<FollowUp, 'contact'>[];
    timeline: TimelineEvent[];
}
export interface ReplyOptions {
    to: string;
    subject: string;
    /** `no_reply` = answers to this address reach nobody. */
    senders: { id: string; email: string; no_reply: boolean }[];
    not_set_up: string | null;
    templates: { id: number; name: string; is_default: boolean; subject: string; body: string }[];
}
/** What the admin bell shows of this module. */
export interface NewMessage { id: number; code: string; name: string; text: string; created_at: string }
export interface ContactAlerts { count: number; items: FollowUp[]; new_messages?: { count: number; items: NewMessage[] } }
export interface PageInfo { page: number; limit: number; totalItems: number; totalPages: number }
export type WhenPayload = { date: string; time: string; timezone: string; reminder_minutes: number };
export type FollowUpPayload = WhenPayload & { title: string; channel: Channel; notes: string };

/* -------------------------------------------------------------------- api -- */

export interface Inbox { kind: 'contact' | 'lead'; key: readonly string[]; messages: string; followUps: string; permission: string; files: { messages: string; 'follow-ups': string } }
export const CONTACT_INBOX: Inbox = {
    kind: 'contact', key: ['contact-messages'], messages: '/contact-messages', followUps: '/contact-follow-ups', permission: 'contact',
    files: { messages: 'contact-messages.csv', 'follow-ups': 'contact-follow-ups.csv' },
};
export const LEAD_INBOX: Inbox = {
    kind: 'lead', key: ['leads'], messages: '/leads', followUps: '/lead-follow-ups', permission: 'leads',
    files: { messages: 'leads.csv', 'follow-ups': 'lead-follow-ups.csv' },
};
export const InboxContext = createContext<Inbox>(CONTACT_INBOX);
export const useInbox = () => useContext(InboxContext);

type Params = Record<string, unknown>;

const get = async <T,>(url: string, params?: Params): Promise<T> => (await apiClient.get(url, { params })).data.data;
const getPage = async <T,>(url: string, params: Params): Promise<{ data: T; pagination: PageInfo }> => {
    const { data } = await apiClient.get(url, { params });
    return { data: data.data, pagination: data.pagination };
};

/** Other people work on the same inbox, so data is fresh for half a minute, not the portal's ten. */
const FRESH = { staleTime: 30 * 1000, refetchOnMount: true as const };

export const contactError = (error: any, fallback = 'Something went wrong. Please try again.'): string =>
    error?.response?.data?.message || (error?.request ? 'Could not reach the server. Please try again.' : fallback);

export const useContactOptions = () => {
    const inbox = useInbox();
    return useQuery({ queryKey: [...inbox.key, 'options'], queryFn: () => get<ContactOptions>(`${inbox.messages}/options`), ...FRESH });
};
export const useContactStats = () => {
    const inbox = useInbox();
    return useQuery({ queryKey: [...inbox.key, 'stats'], queryFn: () => get<ContactStats>(`${inbox.messages}/stats`), ...FRESH });
};
export const useContactList = (params: Params, enabled = true) => {
    const inbox = useInbox();
    return useQuery({
        queryKey: [...inbox.key, 'list', params], queryFn: () => getPage<ContactRow[]>(inbox.messages, params), placeholderData: keepPreviousData, enabled, ...FRESH,
    });
};
/** Loading a message marks it as opened on the server, so the bell is asked again at once. */
export const useContact = (id: number) => {
    const inbox = useInbox();
    const queryClient = useQueryClient();
    const query = useQuery({ queryKey: [...inbox.key, 'details', id], queryFn: () => get<ContactDetails>(`${inbox.messages}/${id}`), ...FRESH });
    const { isSuccess } = query;
    useEffect(() => { if (isSuccess) queryClient.invalidateQueries({ queryKey: [...inbox.key, 'reminders'] }); }, [isSuccess, queryClient, inbox]);
    return query;
};
export const useReplyOptions = (id: number) => {
    const inbox = useInbox();
    return useQuery({ queryKey: [...inbox.key, 'reply', id], queryFn: () => get<ReplyOptions>(`${inbox.messages}/${id}/reply`), ...FRESH });
};
export const useFollowUpHistory = (contactId: number) => {
    const inbox = useInbox();
    return useQuery({
        queryKey: [...inbox.key, 'follow-ups-of', contactId], queryFn: () => get<FollowUpHistory>(`${inbox.messages}/${contactId}/follow-ups`), ...FRESH,
    });
};

/** Internal notes of a message, or of one follow-up. */
export type NotesOf = { kind: 'contact' | 'follow-up'; id: number };
const notesUrl = (inbox: Inbox, { kind, id }: NotesOf) => `${kind === 'contact' ? inbox.messages : inbox.followUps}/${id}/notes`;
export const useNotes = (of: NotesOf) => {
    const inbox = useInbox();
    return useQuery({ queryKey: [...inbox.key, 'notes', of.kind, of.id], queryFn: () => get<InternalNote[]>(notesUrl(inbox, of)), ...FRESH });
};

export const useFollowUpCalendar = (params: Params, enabled: boolean) => {
    const inbox = useInbox();
    return useQuery({
        queryKey: [...inbox.key, 'calendar', params], queryFn: () => get<FollowUp[]>(inbox.followUps, params), placeholderData: keepPreviousData, enabled, ...FRESH,
    });
};
export const useOverdueFollowUps = (params: Params) => {
    const inbox = useInbox();
    return useQuery({
        queryKey: [...inbox.key, 'overdue', params],
        queryFn: () => getPage<{ rows: (FollowUp & { overdue_by: Late })[]; summary: { count: number; oldest: Late | null } }>(`${inbox.followUps}/overdue`, params),
        placeholderData: keepPreviousData, ...FRESH,
    });
};
export const useClosedFollowUps = (params: Params) => {
    const inbox = useInbox();
    return useQuery({
        queryKey: [...inbox.key, 'closed', params], queryFn: () => getPage<FollowUp[]>(`${inbox.followUps}/history`, params), placeholderData: keepPreviousData, ...FRESH,
    });
};
export const useFollowUp = (id: number) => {
    const inbox = useInbox();
    return useQuery({ queryKey: [...inbox.key, 'follow-up', id], queryFn: () => get<FollowUpDetails>(`${inbox.followUps}/${id}`), ...FRESH });
};

/** The bell: messages nobody has opened and follow-ups whose reminder time has come. Asked again every minute. */
export const useContactAlerts = (enabled: boolean, inbox: Inbox) => useQuery({
    queryKey: [...inbox.key, 'reminders'], queryFn: () => get<ContactAlerts>(`${inbox.followUps}/reminders`), refetchInterval: 60 * 1000, retry: false, enabled, ...FRESH,
});

/** Who is emailed about each new message ("" = nobody). Website Builder -> Contact Us. */
export const useAlertEmail = (enabled: boolean) => {
    const inbox = useInbox();
    return useQuery({
        queryKey: [...inbox.key, 'alert-email'], queryFn: () => get<{ email: string }>(`${inbox.messages}/alert-email`), enabled, ...FRESH,
    });
};

/* ----------------------------------------------------------------- writes -- */

export interface ContactWrite { method: 'post' | 'put' | 'patch' | 'delete'; url: (inbox: Inbox) => string; body?: unknown }
export const contactWrites = {
    alertEmail: (email: string): ContactWrite => ({ method: 'put', url: (inbox) => `${inbox.messages}/alert-email`, body: { email } }),
    status: (id: number, body: { status: ContactStatus; note: string; record: boolean }): ContactWrite => ({ method: 'patch', url: (inbox) => `${inbox.messages}/${id}/status`, body }),
    archive: (id: number, reason: string): ContactWrite => ({ method: 'post', url: (inbox) => `${inbox.messages}/${id}/archive`, body: { reason } }),
    spam: (id: number, body: { reason: string; notes: string }): ContactWrite => ({ method: 'post', url: (inbox) => `${inbox.messages}/${id}/spam`, body }),
    remove: (id: number): ContactWrite => ({ method: 'delete', url: (inbox) => `${inbox.messages}/${id}` }),
    reply: (id: number, body: FormData): ContactWrite => ({ method: 'post', url: (inbox) => `${inbox.messages}/${id}/reply`, body }),
    note: (of: NotesOf, body: { note: string; is_pinned: boolean }): ContactWrite => ({ method: 'post', url: (inbox) => notesUrl(inbox, of), body }),
    schedule: (body: FollowUpPayload & { contact_id: number }): ContactWrite => ({ method: 'post', url: (inbox) => inbox.followUps, body }),
    editFollowUp: (id: number, body: FollowUpPayload): ContactWrite => ({ method: 'put', url: (inbox) => `${inbox.followUps}/${id}`, body }),
    reschedule: (id: number, body: WhenPayload & { reason: string }): ContactWrite => ({ method: 'post', url: (inbox) => `${inbox.followUps}/${id}/reschedule`, body }),
    complete: (id: number, body: { outcome: string; notes: string }): ContactWrite => ({ method: 'post', url: (inbox) => `${inbox.followUps}/${id}/complete`, body }),
    cancel: (id: number, body: { reason: string; note: string }): ContactWrite => ({ method: 'post', url: (inbox) => `${inbox.followUps}/${id}/cancel`, body }),
};

/** One mutation for every write: says what happened and reloads everything the page shows. */
export function useContactWrite() {
    const inbox = useInbox();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ method, url, body }: ContactWrite) =>
            (await apiClient.request({ method, url: url(inbox), data: body, ...(body instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {}) })).data as { message: string },
        onSuccess: ({ message }) => {
            toast.success(message);
            queryClient.invalidateQueries({ queryKey: inbox.key });
        },
    });
}

/** Downloads the CSV of what is on the screen. */
export function useContactExport() {
    const inbox = useInbox();
    return useMutation({
        mutationFn: async ({ kind, params }: { kind: 'messages' | 'follow-ups'; params: Params }) => {
            const url = `${kind === 'messages' ? inbox.messages : inbox.followUps}/export`;
            const { data } = await apiClient.get(url, { params, responseType: 'blob' });
            const href = URL.createObjectURL(data as Blob);
            const link = document.createElement('a');
            link.href = href;
            link.download = inbox.files[kind];
            link.click();
            URL.revokeObjectURL(href);
        },
        onError: () => toast.error('The export did not work. Please try again.'),
    });
}
