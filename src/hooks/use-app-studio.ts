import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import type { PaginationMeta } from '@/components/common/table-pagination';

/**
 * Admin → App Studio (2026-12-18): mobile app screens built visually in the admin
 * portal. A theme = name + event category + its design (the App Studio schema). It is
 * created in Home Screen Themes from a theme JSON; App Studio only edits (2026-12-23).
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
    /** The font, icon library or palette was edited after this version was published. */
    library_changed: boolean;
    /** The Home Screen Theme this is the design of; null = made in App Studio itself. */
    home_theme: { id: number; theme_code: string | null; app_studio_only: number; show_to_organizer: number } | null;
    /** Events drawn with this design in the app. */
    event_count: number;
}

/** One setting of a component definition (appStudioCatalog.js). */
export interface StudioProperty {
    key: string;
    label: string;
    /** items (a bar's or the floating buttons) and menuIcons: built-in components only. */
    kind: 'number' | 'color' | 'text' | 'image' | 'choice' | 'toggle' | 'icon' | 'items' | 'menuIcons';
    group: string;
    default?: string | number | boolean;
    min?: number;
    max?: number;
    options?: string[];
    maxLength?: number;
    hidden?: boolean;
    /** The palette colour a new piece starts with; `default` is for a theme without a palette. */
    role?: string;
    /** Icon names tried for a new piece. */
    suggest?: string[];
    /** Shown only while the other setting has one of these values ('set' = filled in). */
    showIf?: Record<string, (string | boolean)[]>;
    /** kind items: what one item has, and what a tap on it may do. */
    fields?: string[];
    actions?: string[];
}

export interface StudioComponent {
    id: number;
    type_key: string;
    label: string;
    category: string;
    description: string | null;
    properties: StudioProperty[];
    behaviour: { dataSource: string | null; action: string; target: string | null };
    can_hold_children: number;
    min_app_version: string;
    status: 'ready' | 'planned';
    is_builtin: number;
    is_active: number;
    dart_name: string | null;
}

export type StudioColors = Record<string, string>;

/** Everything the builder offers: components, fonts, icon libraries, palettes. */
export interface StudioCatalog {
    components: StudioComponent[];
    /** The project library's look, which a new theme starts with; null = none uploaded. */
    library: { name: string; version: string; headingFontId: number; bodyFontId: number; iconSetId: number; paletteId: number } | null;
    fonts: { id: number; name: string; version: number; weights: string[]; is_active: number }[];
    iconSets: { id: number; name: string; icon_count: number; version: number; is_active: number }[];
    palettes: { id: number; name: string; version: number; light: StudioColors; dark: StudioColors | null; is_active: number }[];
    builtinIcons: string[];
    colorRoles: string[];
    /** Event menus by slug, with the icons that suit each. */
    menus: Record<string, { label: string; icons: string[] }>;
    defaultMenuIcons: string[];
    appPages: Record<string, string>;
}

export interface StudioCheck {
    valid: boolean;
    errors: string[];
    warnings: string[];
    design: Record<string, unknown> | null;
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
    /** The published design as a picture: the preview of its home theme. `day`: of a Multi Day theme. */
    savePicture: async (id: number, version: number, file: File, day?: number) => {
        const form = new FormData();
        form.append('version', String(version));
        if (day) form.append('day', String(day));
        form.append('file', file);
        await apiClient.post(`${PATH}/${id}/picture`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    catalog: async () => (await apiClient.get(`${PATH}/catalog`)).data.data.catalog as StudioCatalog,
    /** Every problem of a design (an object or pasted text), without saving it. `forNew`: a theme's first design. */
    validate: async (schema: unknown, forNew = false) => (await apiClient.post(`${PATH}/validate`, { schema, forNew })).data.data as StudioCheck,
    format: async (ids: { headingFontId?: number | null; bodyFontId?: number | null; iconSetId?: number | null; paletteId?: number | null }) =>
        (await apiClient.get(`${PATH}/format`, {
            params: { heading_font_id: ids.headingFontId || undefined, body_font_id: ids.bodyFontId || undefined, icon_set_id: ids.iconSetId || undefined, palette_id: ids.paletteId || undefined },
        })).data.data.format as Record<string, unknown>,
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
        // The builder starts from what is saved now, not from an earlier visit.
        refetchOnMount: 'always',
    });
}

/** Refetched on return to the tab: the library may have been edited in another one. */
export function useAppStudioCatalog() {
    return useQuery({ queryKey: [...KEY, 'catalog'], queryFn: appStudioApi.catalog, refetchOnWindowFocus: true, staleTime: 0 });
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
    // Publishing also decides whether the home theme of the design may be offered.
    return () => Promise.all([KEY, ['home-screen-templates']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

/** Replaces a saved design with a checked one, as a draft. The caller asked first. */
export function useReplaceDesign() {
    const queryClient = useQueryClient();
    return async (id: number, schema: unknown) => {
        const { draft_revision } = await appStudioApi.getDesign(id);
        queryClient.setQueryData([...KEY, 'design', id], await appStudioApi.saveDesign(id, schema, draft_revision));
        void queryClient.invalidateQueries({ queryKey: KEY });
    };
}
