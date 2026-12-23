import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import { apiMessage, type StudioColors, type StudioComponent } from '@/hooks/use-app-studio';

/**
 * Admin → App Studio → Library (2026-12-22): the fonts, icon libraries, colour palettes
 * and components App Studio themes use.
 *
 * Backend: `/api/v1/app-studio-fonts`, `-icon-sets`, `-palettes`, `-components`
 * (appStudioAssets.service.js). A published theme holds its own copy of the values, so
 * editing here never changes a live theme until it is published again.
 */

interface LibraryRow {
    id: number;
    name: string;
    version: number;
    is_active: number;
    /** Names of the themes (draft or published) that use it; a used one cannot be deleted. */
    used_by: string[];
    /** Came with the project library ZIP; cannot be deleted. */
    in_library?: boolean;
    updated_at: string;
}
export interface StudioFont extends LibraryRow {
    files: Record<string, { url: string; name: string; size: number; version: number }>;
}
export interface StudioIconSet extends LibraryRow {
    font_name: string;
    config_format: string;
    icon_count: number;
}
export interface StudioPalette extends LibraryRow {
    light: StudioColors;
    dark: StudioColors | null;
}
export interface StudioComponentRow extends StudioComponent {
    used_by: string[];
    in_library?: boolean;
}

export interface LibraryRows {
    fonts: StudioFont;
    'icon-sets': StudioIconSet;
    palettes: StudioPalette;
    components: StudioComponentRow;
}
export type LibraryKind = keyof LibraryRows;

const KEY = 'app-studio-themes'; // shared with the themes: the builder's catalogue refreshes too
const path = (kind: LibraryKind) => `/app-studio-${kind}`;

export function useLibrary<K extends LibraryKind>(kind: K) {
    return useQuery({
        queryKey: [KEY, 'library', kind],
        queryFn: async () => (await apiClient.get(path(kind), { params: { page: 1, limit: 500 } })).data.data as LibraryRows[K][],
    });
}

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };
const saveRow = async (kind: LibraryKind, id: number | null, body: FormData | Record<string, unknown>) => {
    const config = body instanceof FormData ? MULTIPART : undefined;
    return (id ? await apiClient.put(`${path(kind)}/${id}`, body, config) : await apiClient.post(path(kind), body, config)).data;
};

/** Add (id null) or edit; the form shows the problem itself, so there is no error toast. */
export function useSaveLibraryRow(kind: LibraryKind) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, body }: { id: number | null; body: FormData | Record<string, unknown> }) => saveRow(kind, id, body),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [KEY] });
            toast.success('Saved');
        },
    });
}

export function useSwitchLibraryRow(kind: LibraryKind) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, on }: { id: number; on: boolean }) => apiClient.patch(`${path(kind)}/${id}/status`, { is_active: on ? 1 : 0 }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
        onError: (e) => toast.error(apiMessage(e, 'Could not change it. Try again.')),
    });
}

export function useDeleteLibraryRow(kind: LibraryKind) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => apiClient.delete(`${path(kind)}/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [KEY] });
            toast.success('Deleted');
        },
        onError: (e) => toast.error(apiMessage(e, 'Could not delete it. Try again.')),
    });
}

export const iconSetApi = {
    /** { iconName: character code } */
    glyphs: async (id: number) => (await apiClient.get(`${path('icon-sets')}/${id}/glyphs`)).data.data.glyphs as Record<string, number>,
};

export function useIconGlyphs(set: { id: number; version: number } | null) {
    return useQuery({
        queryKey: [KEY, 'glyphs', set?.id, set?.version],
        queryFn: () => iconSetApi.glyphs(set!.id),
        enabled: !!set,
        staleTime: Infinity,
    });
}

/** The developer's .dart file: kept for reading only. */
export const dartApi = {
    upload: async (id: number, file: File) => {
        const form = new FormData();
        form.append('file', file);
        await apiClient.put(`${path('components')}/${id}/dart`, form, MULTIPART);
    },
    remove: async (id: number) => { await apiClient.delete(`${path('components')}/${id}/dart`); },
    href: (id: number) => `/api/proxy/v1${path('components')}/${id}/dart`,
};

/* ---------------------------------------------------------- @font-face -- */

/**
 * Straight from the backend, not through /api/proxy: the file route is public and sends
 * the CORS headers a web font needs. The version in the address makes a replaced file load.
 */
const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api/v1').replace(/\/$/, '');
export const fontFamilyOf = (f: { id: number; version: number }) => `ei-font-${f.id}-v${f.version}`;
export const iconFamilyOf = (s: { id: number; version: number }) => `ei-icons-${s.id}-v${s.version}`;

export const fontFaceCss = (
    fonts: { id: number; version: number; weights: string[] }[],
    iconSet?: { id: number; version: number } | null,
) => [
    ...fonts.flatMap((font) => font.weights.map((w) => `@font-face{font-family:"${fontFamilyOf(font)}";font-weight:${Number(w)};src:url("${API}/app-studio-fonts/${font.id}/file/${Number(w)}?v=${font.version}");font-display:swap;}`)),
    ...(iconSet ? [`@font-face{font-family:"${iconFamilyOf(iconSet)}";src:url("${API}/app-studio-icon-sets/${iconSet.id}/file?v=${iconSet.version}");font-display:block;}`] : []),
].join('');
