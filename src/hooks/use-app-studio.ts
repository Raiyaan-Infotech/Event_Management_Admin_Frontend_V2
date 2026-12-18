import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import type { PaginationMeta } from '@/components/common/table-pagination';

/**
 * Admin → App Studio (2026-12-18): mobile app screens built visually in the admin
 * portal. A theme = name + event category + its design (the App Studio schema).
 * Save keeps a draft; Publish makes the draft the published version the mobile app
 * will read (the app is connected later).
 *
 * Backend: `/api/v1/app-studio-themes` (appStudioTheme.service.js). Permissions: the
 * Home Screen Themes ones (home_screen_templates.*).
 */

const PATH = '/app-studio-themes';
const KEY = ['app-studio-themes'];

export interface AppStudioTheme {
    id: number;
    name: string;
    event_category_id: number | null;
    eventCategory?: { id: number; name: string; icon?: string | null } | null;
    /** Published version, 0 = never published. */
    version: number;
    draft_revision: number;
    published_at: string | null;
    is_active: number;
    created_at: string;
    updated_at: string;
}

export interface AppStudioDesign {
    id: number;
    name: string;
    event_category_id: number | null;
    eventCategory: { id: number; name: string } | null;
    is_active: number;
    /** The App Studio schema (schemaVersion 1); null until first saved. */
    draft: Record<string, unknown> | null;
    draft_revision: number;
    published: Record<string, unknown> | null;
    version: number;
    published_at: string | null;
    has_unpublished_changes: boolean;
}

export interface AppStudioListParams {
    page?: number;
    limit?: number;
    search?: string;
    event_category_id?: number;
    status?: string;
}

/** The backend's message, else a plain fallback. */
export const apiMessage = (e: unknown, fallback: string): string => {
    const err = e as { response?: { data?: { message?: string } } };
    return err?.response?.data?.message || fallback;
};

export const appStudioApi = {
    list: async (params: AppStudioListParams = {}) =>
        (await apiClient.get(PATH, { params: { page: 1, limit: 12, ...params } })).data as {
            data: AppStudioTheme[];
            pagination: PaginationMeta;
        },
    create: async (data: { name: string; event_category_id: number | null }) =>
        (await apiClient.post(PATH, data)).data.data.theme as AppStudioTheme,
    update: async (id: number, data: Partial<{ name: string; event_category_id: number | null; is_active: number }>) =>
        (await apiClient.put(`${PATH}/${id}`, data)).data.data.theme as AppStudioTheme,
    remove: async (id: number) => {
        await apiClient.delete(`${PATH}/${id}`);
    },
    getDesign: async (id: number) =>
        (await apiClient.get(`${PATH}/${id}/design`)).data.data.design as AppStudioDesign,
    saveDesign: async (id: number, schema: unknown, revision: number) =>
        (await apiClient.put(`${PATH}/${id}/design`, { schema, revision })).data.data.design as AppStudioDesign,
    publish: async (id: number) =>
        (await apiClient.post(`${PATH}/${id}/publish`)).data.data.design as AppStudioDesign,
};

export function useAppStudioThemes(params: AppStudioListParams) {
    return useQuery({ queryKey: [...KEY, params], queryFn: () => appStudioApi.list(params) });
}

export function useAppStudioDesign(id: number | null) {
    return useQuery({
        queryKey: [...KEY, 'design', id],
        queryFn: () => appStudioApi.getDesign(id as number),
        enabled: !!id,
        // The builder owns the design once open: no background refetch over unsaved work.
        refetchOnWindowFocus: false,
        staleTime: Infinity,
    });
}

export function useCreateAppStudioTheme() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: appStudioApi.create,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: KEY });
            toast.success('Theme created');
        },
        onError: (e) => toast.error(apiMessage(e, 'Could not create the theme.')),
    });
}

export function useDeleteAppStudioTheme() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: appStudioApi.remove,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: KEY });
            toast.success('Theme deleted');
        },
        onError: (e) => toast.error(apiMessage(e, 'Could not delete the theme.')),
    });
}

export function useInvalidateAppStudio() {
    const queryClient = useQueryClient();
    return () => queryClient.invalidateQueries({ queryKey: KEY });
}
