import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import type { StudioColors } from '@/hooks/use-app-studio';

/**
 * Admin → App Studio → Project library (2026-12-23): the UI library ZIP of the whole
 * project, not of one theme. New themes start with its fonts, icons and colours.
 *
 * Backend: `/api/v1/app-studio-library` (appStudioLibrary.service.js). `check` saves nothing;
 * `import` sends the same file again with the check's token.
 */

const PATH = '/app-studio-library';
const KEY = 'app-studio-themes'; // shared: the builder's catalogue and the other tabs refresh too

interface LibraryFont { id: number; name: string; version: number; weights: string[] }
export interface ComponentMatch {
    match: string[];
    different: { type: string; notes: string }[];
    /** Not drawn by the portal and the app: a developer and a new app version are needed. */
    unknown: string[];
    missing: string[];
}
export interface ProjectLibrary {
    name: string;
    project: string | null;
    version: string;
    file_name: string;
    uploaded_at: string;
    uploaded_by: string | null;
    heading_font: LibraryFont | null;
    body_font: LibraryFont | null;
    icons: { id: number; name: string; icon_count: number; version: number } | null;
    palettes: { id: number; name: string; light: StudioColors; dark: StudioColors | null; is_active: number; is_default: boolean }[];
    components: ComponentMatch;
}

export type PartStatus = 'new' | 'changed' | 'same';
export interface LibraryCheck {
    token: string;
    can_import: boolean;
    file_name: string;
    library: { name: string; project: string | null; version: string | null };
    current_version: string | null;
    change: 'first' | 'newer' | 'same' | 'older' | null;
    fonts: { slot: 'heading' | 'body'; name: string; weights: string[]; status: PartStatus; used_by: string[] }[];
    icons: { name: string; count: number; status: PartStatus; added: number; removed: number; removed_names: string[]; used_by: string[] } | null;
    palettes: { key: string; name: string; status: PartStatus; is_default: boolean; light: StudioColors; dark: StudioColors | null; used_by: string[] }[];
    /** In the library now, not in this ZIP. */
    removed: { kind: string; name: string; used_by: string[] }[];
    components: ComponentMatch;
    problems: string[];
    /** Needs an explicit yes. */
    confirm: string[];
    notes: string[];
}

const form = (file: File, more: Record<string, string> = {}) => {
    const body = new FormData();
    // Text fields first: the server has them all when the file arrives.
    for (const [k, v] of Object.entries(more)) body.append(k, v);
    body.append('file', file);
    return body;
};
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 };

export function useProjectLibrary() {
    return useQuery({
        queryKey: [KEY, 'project-library'],
        queryFn: async () => (await apiClient.get(PATH)).data.data.library as ProjectLibrary | null,
    });
}

export function useCheckLibraryZip() {
    return useMutation({
        mutationFn: async (file: File) => (await apiClient.post(`${PATH}/check`, form(file), MULTIPART)).data.data.check as LibraryCheck,
    });
}

/** The popup shows a problem itself, so there is no error toast. */
export function useImportLibraryZip() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ file, token, accept }: { file: File; token: string; accept: boolean }) =>
            (await apiClient.post(`${PATH}/import`, form(file, { token, accept: accept ? '1' : '0', license_confirmed: '1' }), MULTIPART)).data.data.library as ProjectLibrary,
        onSuccess: (library) => {
            queryClient.setQueryData([KEY, 'project-library'], library);
            queryClient.invalidateQueries({ queryKey: [KEY] });
            toast.success(`Project library ${library.version} is in use`);
        },
    });
}
