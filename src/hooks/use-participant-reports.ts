import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, isApprovalRequired } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import { contactError, type PageInfo } from '@/hooks/use-contacts';

/** Participant Reports (2026-12-29): what app participants reported about each other. */
export type ReportStatus = 'open' | 'closed';

export interface ParticipantReport {
    id: number;
    code: string;
    status: ReportStatus;
    reason: string;
    reason_label: string;
    note: string | null;
    times_reported: number;
    created_at: string;
    last_reported_at: string;
    closed_at: string | null;
    closed_by: string | null;
    event: { id: number; name: string | null };
    /** `id` is null once the reporter deleted their account. */
    reporter: { id: number | null; name: string };
    /** `name` is the name when reported, `name_now` and `photo_now` what the account shows today. */
    reported: { id: number; name: string; name_now: string | null; photo_now: string | null };
}

interface ReportList { rows: ParticipantReport[]; counts: Record<ReportStatus, number>; pagination: PageInfo }
interface ReportOptions { reasons: { value: string; label: string }[]; timezone: string }

const PATH = '/participant-reports';
const KEY = ['participant-reports'];

export const useReportOptions = () => useQuery({
    queryKey: [...KEY, 'options'],
    queryFn: async () => (await apiClient.get(`${PATH}/options`)).data.data as ReportOptions,
    staleTime: 10 * 60 * 1000,
});

export const useParticipantReports = (params: { status?: ReportStatus; reason?: string; search?: string; page: number; limit: number }) => useQuery({
    queryKey: [...KEY, 'list', params],
    queryFn: async () => (await apiClient.get(PATH, { params })).data.data as ReportList,
    placeholderData: keepPreviousData,
});

export function useReportStatus() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, status }: { id: number; status: ReportStatus }) => apiClient.patch(`${PATH}/${id}/status`, { status }),
        onSuccess: (_data, { status }) => { toast.success(status === 'closed' ? 'Report closed' : 'Report opened again'); },
        onError: (error) => {
            // Sent for approval: api-client says so.
            if (!isApprovalRequired(error)) toast.error(contactError(error, 'The report could not be changed. Please try again.'));
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: [...KEY, 'list'] }),
    });
}
