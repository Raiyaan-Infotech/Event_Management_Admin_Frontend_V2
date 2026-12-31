import { onlineManager, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { PageInfo } from '@/hooks/use-contacts';

/** Organizer Support (2026-12-30): chat with the organizers who use Event Studio. */
export interface SupportOrganizer {
    client_id: number;
    name: string;
    company_name: string | null;
    email: string | null;
    mobile: string | null;
    photo: string | null;
    is_active: boolean;
}

export interface SupportRow extends SupportOrganizer {
    last_message: string | null;
    last_message_at: string | null;
    last_message_mine: boolean;
    unread: number;
    /** Used the portal or an app in the last 3 minutes. */
    online?: boolean;
    status?: 'open' | 'resolved';
}

export interface SupportMessage {
    id: number;
    mine: boolean;
    body: string;
    photo: string | null;
    created_at: string;
    /** The organizer has opened it. */
    seen: boolean;
    /** Who of the team wrote it; the organizer is not told. */
    staff_name: string | null;
}

interface SupportList { organizers: SupportRow[]; unread_total: number; pagination: PageInfo }
interface SupportPage {
    organizer: SupportOrganizer & { online?: boolean; last_seen_at?: string | null };
    messages: SupportMessage[];
    has_more: boolean;
    /** `ended` is null while the conversation is open. A new message opens it again. */
    request?: { status: 'open' | 'resolved'; ended: { ended_at: string; by: 'organizer' | 'team' } | null };
}

const PATH = '/organizer-support';
const KEY = ['organizer-support'];
const get = async <T>(url: string, params?: object) => (await apiClient.get(url, { params })).data.data as T;

/** A poll stops by itself while the browser tab is hidden; coming back reads at once. */
const live = (ms: number) => ({ refetchInterval: ms, refetchOnWindowFocus: 'always' as const, staleTime: 0 });

/** How many organizers wait for an answer: the number in the sidebar. */
export const useSupportUnread = () => useQuery({
    queryKey: [...KEY, 'unread'],
    queryFn: async () => (await get<{ unread: number }>(`${PATH}/unread`)).unread,
    ...live(30_000),
});

export const useSupportList = (params: { search?: string; unread?: true }) => useInfiniteQuery({
    queryKey: [...KEY, 'list', params],
    queryFn: ({ pageParam }) => get<SupportList>(PATH, { ...params, page: pageParam, limit: 30 }),
    initialPageParam: 1,
    getNextPageParam: ({ pagination: p }) => (p.page < p.totalPages ? p.page + 1 : undefined),
    ...live(10_000),
});

/** Pages go back in time: the first one holds the newest messages. */
export const useSupportMessages = (clientId: number) => useInfiniteQuery({
    queryKey: [...KEY, 'messages', clientId],
    queryFn: ({ pageParam }) => get<SupportPage>(`${PATH}/${clientId}/messages`, { before: pageParam, limit: 30 }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (page) => (page.has_more ? page.messages[0]?.id : undefined),
    ...live(5_000),
});

/** Reading a conversation clears its unread number on the server: show that in the list and the sidebar. */
export function useRefreshSupportCounts() {
    const queryClient = useQueryClient();
    return () => {
        queryClient.invalidateQueries({ queryKey: [...KEY, 'list'] });
        queryClient.invalidateQueries({ queryKey: [...KEY, 'unread'] });
    };
}

/** Marks the organizer's request as resolved. Awaited, so the chat shows it when the popup closes. */
export function useEndSupportChat(clientId: number) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (): Promise<void> => { await apiClient.post(`${PATH}/${clientId}/end`); },
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: [...KEY, 'messages', clientId] }),
            queryClient.invalidateQueries({ queryKey: [...KEY, 'list'] }),
        ]),
    });
}

/** Asks the server itself: a browser can say "offline" when it is not. */
export const checkConnection = () => apiClient.get(`${PATH}/unread`).then(() => true, (e) => !!e?.response)
    .then((answered) => { if (answered) onlineManager.setOnline(true); });

export function useSendSupportMessage(clientId: number) {
    const queryClient = useQueryClient();
    return useMutation({
        /** `key` stays the same when the same message is tried again, so it is never saved twice. */
        mutationFn: async ({ body, photo, key }: { body: string; photo: File | null; key: string }): Promise<void> => {
            const url = `${PATH}/${clientId}/messages`;
            if (!photo) { await apiClient.post(url, { body, client_key: key }); return; }
            const form = new FormData();
            form.append('body', body);
            form.append('client_key', key);
            form.append('photo', photo);
            await apiClient.post(url, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60_000 });
        },
        // Awaited, so the message is on the screen when the box is emptied.
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: [...KEY, 'messages', clientId] }),
            queryClient.invalidateQueries({ queryKey: [...KEY, 'list'] }),
        ]),
    });
}
