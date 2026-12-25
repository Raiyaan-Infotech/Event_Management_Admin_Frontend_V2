'use client';

/**
 * The App Studio builder on one saved design: saves and publishes it through the API. Mounted
 * once per design, so a background refetch never replaces unsaved work.
 */

import { useEffect, useRef } from 'react';
import { useSidebar } from '@/components/ui/sidebar';
import { mediaApi } from '@/hooks/use-media';
import { useEventCategories } from '@/hooks/use-menu-management';
import {
    apiMessage, appStudioApi, useInvalidateAppStudio, type AppStudioDesign, type StudioCatalog, type StudioCheck,
} from '@/hooks/use-app-studio';
import { iconSetApi } from '@/hooks/use-app-studio-library';
import AppStudioJsx from './AppStudio';
import './studio.scoped.css';

type FormatIds = { headingFontId: number | null; bodyFontId: number | null; iconSetId: number | null; paletteId: number | null };

/** The builder is plain JSX (Jamal's App Studio source); these are the props it takes. */
interface StudioProps {
    initialSchema: Record<string, unknown>;
    meta: { id: number; name: string; version: number; category: string; categoryId: number | null; libraryChanged: boolean; homeTheme: AppStudioDesign['home_theme']; unpublished: boolean };
    catalog: StudioCatalog;
    categories: { id: number; name: string }[];
    onSave: (schema: unknown, meta: { name: string; categoryId: number | null }) => Promise<unknown>;
    onPublish: () => Promise<unknown>;
    onUploadAsset: (file: File) => Promise<string>;
    onBack: () => void;
    backLabel: string;
    active: boolean;
    onDirty: (dirty: boolean) => void;
    saveRef?: React.RefObject<(() => Promise<boolean>) | null>;
    showLook: boolean | number;
    /** How many events use the design now, for the Update popup. */
    onUsage: () => Promise<{ events: number }>;
    onValidate: (schema: unknown) => Promise<StudioCheck>;
    onLoadFormat: (ids: FormatIds) => Promise<unknown>;
    onLoadGlyphs: (id: number) => Promise<Record<string, number>>;
}
const AppStudio = AppStudioJsx as unknown as React.ComponentType<StudioProps>;

/** API calls whose problem the builder shows in words. */
const readable = <A extends unknown[], R>(call: (...args: A) => Promise<R>, fallback: string) => async (...args: A) => {
    try {
        return await call(...args);
    } catch (e) {
        throw new Error(e instanceof Error && !('response' in e) ? e.message : apiMessage(e, fallback));
    }
};

export default function Builder({ design, draft, catalog, back, onDirty, saveRef, active = true, showLook = false, height, theme, onSyncName }: {
    design: AppStudioDesign;
    draft: Record<string, unknown>;
    catalog: StudioCatalog;
    back: { label: string; go: () => void };
    /** The page asks before leaving with unsaved changes; `saveRef` lets it save them. */
    onDirty: (dirty: boolean) => void;
    saveRef?: React.RefObject<(() => Promise<boolean>) | null>;
    /** false while its tab is hidden: no keyboard shortcuts, and the admin menu is as it was. */
    active?: boolean;
    /** Opens with the Theme panel, where the theme's fonts, icons and colours are; a new number opens it again. */
    showLook?: boolean | number;
    height: string;
    /** The Home Screen Theme this is the design of: its name and category are the design's. */
    theme?: { name: string; event_category_id: number | null; eventCategory?: { name: string } | null };
    /** Copies the theme's name and category to the design's row. */
    onSyncName?: () => Promise<unknown>;
}) {
    const { id } = design;
    const { data: eventCategories } = useEventCategories({ limit: 200, is_active: 1 });
    const invalidate = useInvalidateAppStudio();

    // The builder needs the whole width: fold the admin menu while it is shown, and put it
    // back as it was after that.
    const { open: menuOpen, setOpen: setMenuOpen } = useSidebar();
    useEffect(() => {
        if (!active) return;
        const wasOpen = menuOpen;
        setMenuOpen(false);
        return () => setMenuOpen(wasOpen);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active]);

    // The row as last saved: revision for the save check, name/category to send only when changed.
    const saved = useRef({ revision: design.draft_revision, name: design.name, categoryId: design.event_category_id });
    const categories = (eventCategories?.data ?? []).map((c) => ({ id: Number(c.id), name: String(c.name) }));

    const saveName = async (name: string, categoryId: number | null) => {
        const last = saved.current;
        if (name === last.name && categoryId === last.categoryId) return;
        if (onSyncName) await onSyncName();
        else await appStudioApi.update(id, { name, event_category_id: categoryId });
        last.name = name;
        last.categoryId = categoryId;
    };

    const onSave = readable(async (schema: unknown, meta: { name: string; categoryId: number | null }) => {
        const name = meta.name.trim();
        if (!name) throw new Error('Give the theme a name (Theme tab) before saving.');
        await saveName(name, meta.categoryId);
        const next = await appStudioApi.saveDesign(id, schema, saved.current.revision);
        saved.current.revision = next.draft_revision;
        invalidate();
        return next;
    }, 'Could not save. Try again.');

    const onPublish = readable(async () => {
        if (theme) await saveName(theme.name, theme.event_category_id);
        const next = await appStudioApi.publish(id);
        const pictureProblem = await savePicture(next);
        invalidate();
        return { ...next, pictureProblem };
    }, 'Could not update. Try again.');

    /** The theme's preview picture follows every publish. The design is live already: a problem here only says so. */
    const savePicture = async (next: AppStudioDesign) => {
        if (!next.home_theme) return null;
        try {
            const { designPicture } = await import('./design-picture');
            const days = ((next.draft?.screens ?? []) as { id: string; day?: number }[]).filter((s) => s.day);
            if (!days.length) await appStudioApi.savePicture(id, next.version, await designPicture(next, catalog));
            // One after the other: each is drawn in this page.
            for (const s of days) await appStudioApi.savePicture(id, next.version, await designPicture(next, catalog, s.id), s.day);
            return null;
        } catch (e) {
            const reason = apiMessage(e, e instanceof Error && !('isAxiosError' in e) ? e.message : 'It could not be saved.');
            return `The design is live, but its preview picture was not updated. ${reason} Press Update to try again.`;
        }
    };

    const own = theme ?? design;
    return (
        // The negative margins cancel the admin layout's page padding. They sit on an outer
        // wrapper because studio.scoped.css sets `.ei-app-studio{margin:0}`, which overrode them.
        <div className="-mx-3 -mb-3 sm:-mx-4 sm:-mb-4 md:-mx-5 md:-mb-5">
            <div className="ei-app-studio" style={{ '--ei-studio-height': height } as React.CSSProperties}>
                <AppStudio
                    initialSchema={draft}
                    meta={{ id: design.id, name: own.name, version: design.version, category: own.eventCategory?.name ?? '', categoryId: own.event_category_id, libraryChanged: design.library_changed, homeTheme: design.home_theme, unpublished: design.has_unpublished_changes }}
                    catalog={catalog}
                    categories={categories}
                    active={active}
                    showLook={showLook}
                    onDirty={onDirty}
                    saveRef={saveRef}
                    onSave={onSave}
                    onPublish={onPublish}
                    onUploadAsset={readable(async (file: File) => (await mediaApi.upload(file, 'app-studio')).url, 'Upload failed. Try again.')}
                    onBack={back.go}
                    backLabel={back.label}
                    onUsage={readable(async () => ({ events: (await appStudioApi.getDesign(id)).event_count }), 'Could not check which events use this design.')}
                    onValidate={readable((schema: unknown) => appStudioApi.validate(schema), 'Could not check the design. Try again.')}
                    onLoadFormat={readable(appStudioApi.format, 'Could not load the format. Try again.')}
                    onLoadGlyphs={readable(iconSetApi.glyphs, 'The icons could not be loaded.')}
                />
            </div>
        </div>
    );
}
