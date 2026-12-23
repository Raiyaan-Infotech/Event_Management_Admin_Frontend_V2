import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, isApprovalRequired } from '@/lib/api-client';
import { toast } from '@/lib/toast';

/**
 * Home Screen Themes (Mobile App → Home Screen Themes, 2026-12-11; was "Home Screen
 * Templates"). A theme = Theme ID (THM-001, the id the mobile app codes the design
 * by) + name, event category, screenshot, display order, status, default flag.
 *
 * Backend: `/api/v1/home-screen-templates` (homeScreenTemplate.service.js).
 */

/** Colour roles in order — MUST match COLOR_ROLES in the backend service. */
export const COLOR_ROLES = [
    { key: 'primary', label: 'Primary' },
    { key: 'secondary', label: 'Secondary' },
    { key: 'accent', label: 'Accent' },
    { key: 'background', label: 'Background' },
    { key: 'text', label: 'Text' },
] as const;

export type ColorRoleKey = (typeof COLOR_ROLES)[number]['key'];

export interface TemplateColor {
    key: ColorRoleKey;
    label: string;
    hex: string;
}

/** Theme type (2026-12-12): one home screen for the event, or one per event day. */
export type ThemeScreenType = 'single' | 'multi';

/** Most days a Multi Day theme (and a multi-day event) can have. MUST match MAX_DAYS in the backend. */
export const MAX_THEME_DAYS = 7;

/** One Multi Day screenshot: Day 1..7, no gaps. */
export interface ThemeDayImage {
    day: number;
    image_url: string;
    image_name: string | null;
    image_size: number | null;
}

export interface HomeScreenTemplate {
    id: number;
    /** 'single' = one home screen; 'multi' = one per event day (day_images). */
    screen_type: ThemeScreenType;
    /** Multi only: Day 1..N screenshots (image_url = Day 1's). Empty for single. */
    day_images: ThemeDayImage[];
    /** 1 for single, the number of day screenshots for multi. */
    day_count?: number;
    /** "THM-001". */
    theme_code: string | null;
    name: string;
    is_default: number;
    show_to_organizer: number;
    /** Events using this theme (list + detail). */
    assigned_events?: number;
    /** Distinct organizers of those events (detail only). */
    organizers?: number;
    description: string | null;
    event_category_id: number | null;
    home_screen_category_id: number | null;
    image_url: string | null;
    image_name: string | null;
    image_size: number | null;
    color_count: number;
    colors: TemplateColor[];
    notes: string | null;
    /** 1 active, 0 inactive, 2 pending approval. */
    is_active: number | boolean;
    sort_order: number;
    eventCategory?: { id: number; name: string; icon?: string | null } | null;
    style?: { id: number; name: string; slug: string } | null;
    creator?: { id: number; full_name: string } | null;
    updater?: { id: number; full_name: string } | null;
    has_pending_approval?: boolean;
    /** Its App Studio design; null = none yet. */
    app_studio_theme_id: number | null;
    /** 1 = made with the short Create Theme form: that design is its only look, so it is offered to clients only once published. */
    app_studio_only: number;
    /** Its App Studio design is published: the app draws the events of this theme with it. */
    design_published?: boolean;
    created_at: string;
    updated_at?: string;
}

export interface HomeScreenTemplateStats {
    total: number;
    active: number;
    inactive: number;
    default: number;
    assigned_events: number;
}

export type HomeScreenTemplatePayload = Partial<{
    theme_code: string;
    screen_type: ThemeScreenType;
    day_images: ThemeDayImage[] | null;
    name: string;
    description: string | null;
    /** null = for every event category. */
    event_category_id: number | null;
    image_url: string;
    image_name: string | null;
    image_size: number | null;
    sort_order: number;
    is_active: number;
    is_default: number;
    show_to_organizer: number;
}>;

export interface AssignedEvent {
    id: number;
    name: string;
    start_date: string | null;
    end_date: string | null;
    venue_name: string | null;
    venue_landmark: string | null;
    cover_image: string | null;
    created_at: string;
    derived_status: 'live' | 'upcoming' | 'past' | 'draft' | 'cancelled';
    status_label: string;
    client?: { id: number; name: string } | null;
    category?: { id: number; name: string } | null;
}

export interface AssignedEventsResult {
    theme: { id: number; theme_code: string | null; name: string; image_url: string | null; eventCategory?: { id: number; name: string } | null };
    stats: { assigned: number; live: number; upcoming: number; past: number };
    organizers: { id: number; name: string }[];
    data: AssignedEvent[];
    pagination: { page: number; limit: number; totalItems: number; totalPages: number };
}

interface Paginated<T> {
    data: T[];
    pagination: { page: number; limit: number; totalItems: number; totalPages: number } | null;
}

const KEY = ['home-screen-templates'];
const PATH = '/home-screen-templates';

const api = {
    getAll: async (params?: Record<string, unknown>): Promise<Paginated<HomeScreenTemplate>> => {
        const response = await apiClient.get(PATH, { params: { page: 1, limit: 10, ...params } });
        return {
            data: Array.isArray(response.data.data) ? response.data.data : [],
            pagination: response.data.pagination ?? null,
        };
    },
    getStats: async (): Promise<HomeScreenTemplateStats> => {
        const response = await apiClient.get(`${PATH}/stats`);
        return response.data.data?.stats ?? { total: 0, active: 0, inactive: 0, default: 0, assigned_events: 0 };
    },
    getById: async (id: number | string): Promise<HomeScreenTemplate> => {
        const response = await apiClient.get(`${PATH}/${id}`);
        return response.data.data?.homeScreenTemplate ?? response.data.data;
    },
    create: async (data: HomeScreenTemplatePayload): Promise<HomeScreenTemplate> => {
        const response = await apiClient.post(PATH, data);
        return response.data.data?.homeScreenTemplate ?? response.data.data;
    },
    update: async ({ id, data }: { id: number; data: HomeScreenTemplatePayload }): Promise<HomeScreenTemplate> => {
        const response = await apiClient.put(`${PATH}/${id}`, data);
        return response.data.data?.homeScreenTemplate ?? response.data.data;
    },
    updateStatus: async ({ id, is_active }: { id: number; is_active: boolean }) => {
        const response = await apiClient.patch(`${PATH}/${id}/status`, { is_active });
        return response.data.data?.homeScreenTemplate ?? response.data.data;
    },
    remove: async (id: number): Promise<void> => {
        await apiClient.delete(`${PATH}/${id}`);
    },
    setDefault: async (id: number): Promise<HomeScreenTemplate> => {
        const response = await apiClient.patch(`${PATH}/${id}/default`);
        return response.data.data?.homeScreenTemplate ?? response.data.data;
    },
    /** Without a JSON this only copies the theme's name and category to its design. */
    syncDesign: async (id: number): Promise<void> => {
        await apiClient.post(`${PATH}/${id}/design`);
    },
    assignedEvents: async (id: number | string, params?: Record<string, unknown>): Promise<AssignedEventsResult> => {
        const response = await apiClient.get(`${PATH}/${id}/events`, { params });
        return response.data.data;
    },
};

function onError(queryClient: ReturnType<typeof useQueryClient>, verb: string) {
    return (error: any) => {
        if (isApprovalRequired(error)) {
            queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
            return;
        }
        toast.error(error?.response?.data?.message || `Failed to ${verb} theme`);
    };
}

/** The next free Theme ID from the server — counts deleted themes too (a Theme ID is never reused). */
export function useNextThemeCode(enabled = true) {
    return useQuery({
        queryKey: [...KEY, 'next-code'],
        queryFn: async () => (await apiClient.get(`${PATH}/next-code`)).data.data.theme_code as string,
        enabled,
    });
}

export function useHomeScreenTemplates(params?: Record<string, unknown>) {
    return useQuery({ queryKey: [...KEY, params ?? {}], queryFn: () => api.getAll(params) });
}

export function useHomeScreenTemplateStats() {
    return useQuery({ queryKey: [...KEY, 'stats'], queryFn: api.getStats });
}

export function useHomeScreenTemplate(id: number | string | undefined) {
    return useQuery({
        queryKey: [...KEY, 'detail', id],
        queryFn: () => api.getById(id!),
        enabled: !!id,
    });
}

/** `onSuccess` is a callback — navigation belongs to the component. */
export function useCreateHomeScreenTemplate(onSuccess?: (row: HomeScreenTemplate) => void) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.create,
        onSuccess: (row) => {
            queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
            toast.success('Theme created successfully');
            onSuccess?.(row);
        },
        onError: onError(queryClient, 'create'),
    });
}

export function useUpdateHomeScreenTemplate(onSuccess?: (row: HomeScreenTemplate) => void) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.update,
        onSuccess: (row) => {
            // The open page (its id comes from the address, as text) shows it at once.
            queryClient.setQueryData([...KEY, 'detail', String(row.id)], row);
            queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
            toast.success('Theme updated successfully');
            onSuccess?.(row);
        },
        onError: onError(queryClient, 'update'),
    });
}

export function useUpdateHomeScreenTemplateStatus(onSuccess?: () => void) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.updateStatus,
        onSuccess: (_row, vars) => {
            queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
            toast.success(vars.is_active ? 'Theme activated' : 'Theme deactivated');
            onSuccess?.();
        },
        onError: onError(queryClient, 'update'),
    });
}

export function useSetDefaultHomeScreenTemplate(onSuccess?: () => void) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.setDefault,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
            toast.success('Default theme updated');
            onSuccess?.();
        },
        onError: onError(queryClient, 'update'),
    });
}

/**
 * Create Theme: its details + theme JSON make the theme and its App Studio design together.
 * `onPending`: this user's new themes wait for approval, so there is nothing to open yet.
 */
export function useCreateStudioTheme({ onCreated, onPending, onFailed }: {
    onCreated: (row: HomeScreenTemplate) => void;
    onPending: () => void;
    /** `problems`: everything wrong with the JSON, when that was the reason. */
    onFailed: (message: string, problems: string[]) => void;
}) {
    const queryClient = useQueryClient();
    const refresh = () => {
        queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
        queryClient.invalidateQueries({ queryKey: ['app-studio-themes'] });
    };
    return useMutation({
        mutationFn: async (data: HomeScreenTemplatePayload & { schema: string }): Promise<HomeScreenTemplate> =>
            (await apiClient.post(PATH, { ...data, app_studio_only: 1 })).data.data.homeScreenTemplate,
        onSuccess: (row) => {
            refresh();
            toast.success(`${row.theme_code} created`);
            onCreated(row);
        },
        onError: (error: any) => {
            if (isApprovalRequired(error)) {
                refresh();
                onPending();
                return;
            }
            const answer = error?.response?.data;
            onFailed(answer?.message || 'Could not create the theme. Try again.', Array.isArray(answer?.errors) ? answer.errors.filter((e: unknown) => typeof e === 'string') : []);
        },
    });
}

/** The first App Studio design of a theme that has none, from its theme JSON. */
export function useAddThemeDesign() {
    const queryClient = useQueryClient();
    return async (id: number, schema: string): Promise<void> => {
        try {
            await apiClient.post(`${PATH}/${id}/design`, { schema });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: KEY }),
                queryClient.invalidateQueries({ queryKey: ['app-studio-themes'] }),
            ]);
        } catch (e: any) {
            throw new Error(e?.response?.data?.message || 'The design could not be saved. Try again.');
        }
    };
}

/** The design's own copy of the theme's name and category follows the theme. */
export function useSyncDesignName(themeId: number) {
    const queryClient = useQueryClient();
    return async () => {
        await api.syncDesign(themeId);
        void queryClient.invalidateQueries({ queryKey: ['app-studio-themes'] });
    };
}

export function useThemeAssignedEvents(id: number | string | undefined, params?: Record<string, unknown>) {
    return useQuery({
        queryKey: [...KEY, 'events', id, params ?? {}],
        queryFn: () => api.assignedEvents(id!, params),
        enabled: !!id,
    });
}

export function useDeleteHomeScreenTemplate(onDeleted?: () => void) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: api.remove,
        onSuccess: () => {
            onDeleted?.();
            queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
            toast.success('Theme deleted successfully');
        },
        onError: onError(queryClient, 'delete'),
    });
}

/** `#abc` → `#AABBCC`; invalid → null. Mirrors the backend. */
export const normaliseHex = (raw: string): string | null => {
    const body = String(raw || '').trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]+$/.test(body)) return null;
    if (body.length === 3) return `#${body.split('').map((c) => c + c).join('').toUpperCase()}`;
    if (body.length === 6) return `#${body.toUpperCase()}`;
    return null;
};
