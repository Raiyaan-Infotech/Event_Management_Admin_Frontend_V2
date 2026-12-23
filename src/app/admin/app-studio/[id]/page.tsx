'use client';

/**
 * Admin → App Studio → builder (2026-12-18). Loads the theme's saved design, hands it
 * to the App Studio builder, and saves / publishes through the API. The builder is
 * mounted once per theme load, so a background refetch never replaces unsaved work.
 */

import { useEffect, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useSidebar } from '@/components/ui/sidebar';
import { mediaApi } from '@/hooks/use-media';
import { useEventCategories } from '@/hooks/use-menu-management';
import {
    apiMessage, appStudioApi, useAppStudioCatalog, useAppStudioDesign, useInvalidateAppStudio, type StudioCatalog, type StudioCheck,
} from '@/hooks/use-app-studio';
import { iconSetApi } from '@/hooks/use-app-studio-library';
import AppStudioJsx from '../_components/AppStudio';
import '../_components/studio.scoped.css';

/** The builder is plain JSX (Jamal's App Studio source); these are the props it takes. */
interface StudioProps {
    initialSchema: Record<string, unknown> | null;
    meta: { id: number; name: string; version: number; category: string; categoryId: number | null; libraryChanged: boolean; homeTheme: { id: number; theme_code: string | null } | null };
    catalog: StudioCatalog;
    categories: { id: number; name: string }[];
    onSave: (schema: unknown, meta: { name: string; categoryId: number | null }) => Promise<unknown>;
    onPublish: () => Promise<unknown>;
    onUploadAsset: (file: File) => Promise<string>;
    onBack: () => void;
    backLabel: string;
    onValidate: (schema: unknown) => Promise<StudioCheck>;
    onLoadFormat: (ids: { headingFontId: number | null; bodyFontId: number | null; iconSetId: number | null; paletteId: number | null }) => Promise<unknown>;
    onLoadGlyphs: (id: number) => Promise<Record<string, number>>;
}
const AppStudio = AppStudioJsx as unknown as React.ComponentType<StudioProps>;

export default function AppStudioBuilderPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const id = Number(params.id) || null;
    const { data: design, isError: designFailed, error: designError } = useAppStudioDesign(id);
    const { data: catalog, isError: catalogFailed, error: catalogError } = useAppStudioCatalog();
    // A failed background refetch keeps the catalogue already loaded: the builder stays open.
    const isError = designFailed || (catalogFailed && !catalog);
    const error = designError ?? catalogError;
    const { data: eventCategories } = useEventCategories({ limit: 200, is_active: 1 });
    const invalidate = useInvalidateAppStudio();
    // Back returns to where Edit Theme was pressed; without ?from= (App Studio's own list, an
    // old link) to the App Studio list.
    const from = useSearchParams().get('from');
    const THEMES = '/admin/home-screen-templates';
    const back = from === 'details' && design?.home_theme ? { href: `${THEMES}/${design.home_theme.id}`, label: 'Back to theme details' }
        : from === 'grid' ? { href: `${THEMES}?view=grid`, label: 'Back to Home Screen Themes' }
            : from === 'themes' || from === 'details' ? { href: THEMES, label: 'Back to Home Screen Themes' }
                : { href: '/admin/app-studio', label: 'Back to App Studio' };

    // The builder needs the whole width: fold the admin menu while it is open, and put it
    // back as it was on leaving.
    const { open: menuOpen, setOpen: setMenuOpen } = useSidebar();
    const menuWasOpen = useRef(menuOpen);
    useEffect(() => {
        const wasOpen = menuWasOpen.current;
        setMenuOpen(false);
        return () => setMenuOpen(wasOpen);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // The row as last saved: revision for the save check, name/category to send only when changed.
    const saved = useRef<{ revision: number; name: string; categoryId: number | null } | null>(null);
    if (design && !saved.current) {
        saved.current = { revision: design.draft_revision, name: design.name, categoryId: design.event_category_id };
    }

    if ((!design || !catalog) && !isError && id) {
        return (
            <div className="flex h-[60vh] items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading App Studio…
            </div>
        );
    }
    if (isError || !design || !catalog || !id) {
        return (
            <Card className="mx-auto mt-10 max-w-md space-y-3 p-6 text-center">
                <p className="font-semibold">This theme could not be opened.</p>
                <p className="text-sm text-muted-foreground">{apiMessage(error, 'It may have been deleted.')}</p>
                <Button onClick={() => router.push(back.href)}>{back.label}</Button>
            </Card>
        );
    }

    const categories = (eventCategories?.data ?? []).map((c) => ({ id: Number(c.id), name: String(c.name) }));

    const onSave = async (schema: unknown, meta: { name: string; categoryId: number | null }) => {
        const last = saved.current!;
        try {
            const name = meta.name.trim();
            if (!name) throw new Error('Give the theme a name (Theme tab) before saving.');
            if (name !== last.name || meta.categoryId !== last.categoryId) {
                await appStudioApi.update(id, { name, event_category_id: meta.categoryId });
                last.name = name;
                last.categoryId = meta.categoryId;
            }
            const next = await appStudioApi.saveDesign(id, schema, last.revision);
            last.revision = next.draft_revision;
            invalidate();
            return next;
        } catch (e) {
            throw new Error(e instanceof Error && !('response' in e) ? e.message : apiMessage(e, 'Could not save. Try again.'));
        }
    };

    const onPublish = async () => {
        try {
            const next = await appStudioApi.publish(id);
            invalidate();
            return next;
        } catch (e) {
            throw new Error(apiMessage(e, 'Could not publish. Try again.'));
        }
    };

    const onUploadAsset = async (file: File) => {
        try {
            return (await mediaApi.upload(file, 'app-studio')).url;
        } catch (e) {
            throw new Error(e instanceof Error && !('response' in e) ? e.message : apiMessage(e, 'Upload failed. Try again.'));
        }
    };

    /** API calls whose problem the builder shows in words. */
    const readable = <A extends unknown[], R>(call: (...args: A) => Promise<R>, fallback: string) => async (...args: A) => {
        try {
            return await call(...args);
        } catch (e) {
            throw new Error(apiMessage(e, fallback));
        }
    };

    return (
        // The negative margins cancel the admin layout's page padding. They sit on an outer
        // wrapper because studio.scoped.css sets `.ei-app-studio{margin:0}`, which overrode them.
        <div className="-m-3 sm:-m-4 md:-m-5">
        <div className="ei-app-studio" style={{ '--ei-studio-height': 'calc(100dvh - 64px)' } as React.CSSProperties}>
            <AppStudio
                key={design.id}
                initialSchema={design.draft}
                meta={{ id: design.id, name: design.name, version: design.version, category: design.eventCategory?.name ?? '', categoryId: design.event_category_id, libraryChanged: design.library_changed, homeTheme: design.home_theme }}
                catalog={catalog}
                categories={categories}
                onSave={onSave}
                onPublish={onPublish}
                onUploadAsset={onUploadAsset}
                onBack={() => router.push(back.href)}
                backLabel={back.label}
                onValidate={readable(appStudioApi.validate, 'Could not check the design. Try again.')}
                onLoadFormat={readable(appStudioApi.format, 'Could not load the format. Try again.')}
                onLoadGlyphs={readable(iconSetApi.glyphs, 'The icons could not be loaded.')}
            />
        </div>
        </div>
    );
}
