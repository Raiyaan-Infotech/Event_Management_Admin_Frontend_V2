import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, isApprovalRequired } from '@/lib/api-client';
import { toast } from '@/lib/toast';

/** Ad Management: the ads in the mobile app's Home carousel. */
export type BannerType = 'text' | 'image';
export type ButtonStyle = 'Primary' | 'Outline' | 'Ghost';
export type ButtonLayout = 'left' | 'center' | 'right' | 'space-between' | 'stack';
export type ContentAlign = 'left' | 'center' | 'right';
/** How the ad comes in on the app's Home. */
export type BannerTransition = 'slide' | 'fade' | 'zoom' | 'none';
export const TRANSITIONS: readonly (readonly [BannerTransition, string])[] = [['slide', 'Slide'], ['fade', 'Fade'], ['zoom', 'Zoom'], ['none', 'None']];

export interface BannerButton {
    enabled: boolean;
    label: string;
    style: ButtonStyle;
    /** 'enquiry' = the app's enquiry form (no `link`); an image ad has only this one, for a tap on the picture. */
    link_type: 'page' | 'url' | 'enquiry';
    link: string;
}

/** What the form edits and the preview draws. */
export interface BannerDesign {
    type: BannerType;
    image_url: string | null;
    title: string | null;
    description: string | null;
    title_color: string;
    description_color: string;
    overlay_enabled: boolean | number;
    overlay_color: string;
    overlay_opacity: number;
    button_1_json: BannerButton | null;
    button_2_json: BannerButton | null;
    button_layout: ButtonLayout;
    content_alignment: ContentAlign;
    transition: BannerTransition;
}

export interface AppBanner extends BannerDesign {
    id: number;
    sort_order: number;
    is_active: number;
    has_pending_approval?: boolean;
}

export type BannerPayload = BannerDesign & { sort_order: number | null; is_active: boolean };

const PATH = '/app-banners';
const KEY = ['app-banners'];

export const useAppBanners = () => useQuery({
    queryKey: [...KEY, 'list'],
    // All of them on one page: their order is set there.
    queryFn: async () => (await apiClient.get(PATH, { params: { limit: 500 } })).data.data as AppBanner[],
});

export const useAppBanner = (id: number | null) => useQuery({
    queryKey: [...KEY, 'detail', id],
    queryFn: async () => (await apiClient.get(`${PATH}/${id}`)).data.data.appBanner as AppBanner,
    enabled: !!id,
});

function useWrite<V>(write: (v: V) => Promise<unknown>, done: string | null, failed: string) {
    const queryClient = useQueryClient();
    const refresh = () => queryClient.invalidateQueries({ queryKey: KEY, refetchType: 'all' });
    return useMutation({
        mutationFn: write,
        onSuccess: () => { if (done) toast.success(done); return refresh(); },
        onError: (error: Error & { response?: { data?: { message?: string } } }) => {
            // Sent for approval: api-client says so.
            if (!isApprovalRequired(error)) toast.error(error.response?.data?.message || failed);
            return refresh();
        },
    });
}

export const useSaveAppBanner = (id: number | null) => useWrite(
    (data: BannerPayload) => (id ? apiClient.put(`${PATH}/${id}`, data) : apiClient.post(PATH, data)),
    id ? 'Ad saved' : 'Ad created', 'The ad could not be saved. Please try again.',
);
export const useAppBannerStatus = () => useWrite(
    ({ id, is_active }: { id: number; is_active: boolean }) => apiClient.patch(`${PATH}/${id}/status`, { is_active }),
    null, 'The ad could not be switched. Please try again.',
);
export const useReorderAppBanners = () => useWrite(
    (ids: number[]) => apiClient.patch(`${PATH}/reorder`, { items: ids.map((id, i) => ({ id, sort_order: i + 1 })) }),
    null, 'The order could not be saved. Please try again.',
);
export const useDeleteAppBanner = () => useWrite(
    (id: number) => apiClient.delete(`${PATH}/${id}`), 'Ad deleted', 'The ad could not be deleted. Please try again.',
);
