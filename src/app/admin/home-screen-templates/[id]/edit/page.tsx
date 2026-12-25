'use client';

/**
 * Edit Theme (2026-12-23): Content (the theme's details) and App Studio (its design) as two tabs
 * of one page. The tab is in the address, so reload and the browser's Back work. Both stay
 * mounted while switching, so unsaved work in either is kept; leaving the page asks first.
 */

import { Suspense, useCallback, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import { FileText, Loader2, Palette } from 'lucide-react';
import { PageLoader } from '@/components/common/page-loader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { apiMessage, useAppStudioCatalog, useAppStudioDesign, useReplaceDesign, type AppStudioDesign } from '@/hooks/use-app-studio';
import { useAddThemeDesign, useSyncDesignName, type HomeScreenTemplate } from '@/hooks/use-home-screen-templates';
import { useLeaveGuard } from '@/components/common/use-leave-guard';
import { ThemeAssets, draftLook } from '../../../app-studio/_components/theme-assets';
import { AddDesign } from '../../_components/add-design';
import { HomeScreenTemplateForm } from '../../_components/home-screen-template-form';
import { ReplaceDesign } from '../../_components/replace-design';
import { ThemePage } from '../../_components/theme-page';
import { ThemeCodeChip, isMultiTheme, isStudioTheme, themeRoutes, type EditTab } from '../../_components/theme-ui';

const Loading = () => (
    <div className="flex h-[60vh] items-center justify-center gap-2 text-muted-foreground" role="status">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Loading App Studio…
    </div>
);
// The builder is loaded when its tab is first opened.
const Builder = dynamic(() => import('../../../app-studio/_components/builder'), { ssr: false, loading: Loading });

export default function EditThemePage() {
    return <Suspense fallback={<PageLoader open />}><ThemePage>{(t) => <EditTheme theme={t} />}</ThemePage></Suspense>;
}

/** The theme's design. `none`: it never had one, or it was deleted in App Studio. */
function useThemeDesign(theme: HomeScreenTemplate) {
    const id = isMultiTheme(theme) && !isStudioTheme(theme) ? null : theme.app_studio_theme_id;
    const { data, error, isFetchedAfterMount, refetch } = useAppStudioDesign(id);
    const gone = (error as { response?: { status?: number } } | null)?.response?.status === 404;
    return {
        design: id && !gone && isFetchedAfterMount ? data ?? null : null,
        none: !id || gone,
        error: gone || data ? null : error,
        retry: () => void refetch(),
    };
}
type ThemeDesign = ReturnType<typeof useThemeDesign>;

function EditTheme({ theme }: { theme: HomeScreenTemplate }) {
    const params = useSearchParams();
    const pathname = usePathname();
    const tab: EditTab = params.get('tab') === 'studio' ? 'studio' : 'content';
    const [opened, setOpened] = useState(tab === 'studio');
    if (tab === 'studio' && !opened) setOpened(true);

    const saved = useThemeDesign(theme);
    // Counts replaced designs: the builder then starts again with the new one.
    const [replaced, setReplaced] = useState(0);
    const saveStudio = useRef<(() => Promise<boolean>) | null>(null);

    const [unsaved, setUnsaved] = useState({ form: false, json: false, studio: false });
    const mark = useMemo(() => {
        const set = (key: keyof typeof unsaved) => (dirty: boolean) => setUnsaved((u) => (u[key] === dirty ? u : { ...u, [key]: dirty }));
        return { form: set('form'), json: set('json'), studio: set('studio') };
    }, []);
    const content = unsaved.form || unsaved.json;

    const openTab = useCallback((next: string) => {
        const query = new URLSearchParams(window.location.search);
        if ((query.get('tab') ?? 'content') === next) return;
        query.set('tab', next);
        query.delete('new');
        // Only the tab changes: no request, and both tabs stay as they are.
        window.history.pushState(null, '', `${pathname}?${query}`);
    }, [pathname]);

    // Counted: each press opens the Theme panel, also of a builder that is already there.
    const [look, setLook] = useState(params.get('new') === '1' ? 1 : 0);
    const openAssets = () => { setLook((n) => n + 1); openTab('studio'); };

    const hasBuilder = !!saved.design?.draft;
    const { leave, popup } = useLeaveGuard({
        dirty: content || unsaved.studio,
        message: `Not saved yet: ${[unsaved.form && 'the theme details in Content', unsaved.json && 'the JSON in Content, which is not used yet', unsaved.studio && 'the design in App Studio'].filter(Boolean).join(', and ')}.`,
        onSave: unsaved.studio && !content && hasBuilder
            ? async () => {
                const done = await saveStudio.current!();
                if (!done) openTab('studio');
                return done;
            }
            : undefined,
        saveLabel: 'Save draft and leave',
    });
    const from = params.get('from');
    const back = from === 'details' ? { label: 'Back to Theme Details', go: () => leave(themeRoutes.view(theme.id)) }
        : from === 'studio' ? { label: 'Back to App Studio list', go: () => leave('/admin/app-studio') }
            : { label: 'Back to Themes List', go: () => leave(from === 'grid' ? themeRoutes.grid : themeRoutes.list) };

    return (
        <>
            <div className="-mx-3 -mt-3 flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-card px-3 py-2 sm:-mx-4 sm:-mt-4 sm:px-4 md:-mx-5 md:-mt-5 md:px-5">
                <Tabs value={tab} onValueChange={openTab} className="w-auto">
                    <TabsList aria-label="Edit Theme">
                        <Tab value="content" icon={FileText} unsaved={content}>Content</Tab>
                        <Tab value="studio" icon={Palette} unsaved={unsaved.studio}>App Studio</Tab>
                    </TabsList>
                </Tabs>
                <div className="flex min-w-0 flex-1 basis-48 items-center gap-2">
                    <h1 className="truncate text-sm font-semibold" title={theme.name}>{theme.name}</h1>
                    <ThemeCodeChip code={theme.theme_code} />
                </div>
            </div>

            <div role="tabpanel" id="panel-content" aria-labelledby="tab-content" hidden={tab !== 'content'} className="pt-4">
                <HomeScreenTemplateForm
                    initial={theme}
                    onDirty={mark.form}
                    back={back}
                    designCard={isStudioTheme(theme) ? (
                        <DesignCard key={replaced} theme={theme} saved={saved} studioDirty={unsaved.studio} onDirty={mark.json} onReplaced={() => setReplaced((n) => n + 1)} onAssets={openAssets} />
                    ) : null}
                />
            </div>
            <div role="tabpanel" id="panel-studio" aria-labelledby="tab-studio" hidden={tab !== 'studio'}>
                {opened ? (
                    <StudioPanel key={replaced} theme={theme} saved={saved} active={tab === 'studio'} showLook={look} onDirty={mark.studio} saveRef={saveStudio} back={back} />
                ) : null}
            </div>
            {popup}
        </>
    );
}

function Tab({ value, icon: Icon, unsaved, children }: { value: EditTab; icon: React.ComponentType<{ className?: string }>; unsaved: boolean; children: React.ReactNode }) {
    return (
        <TabsTrigger value={value} id={`tab-${value}`} aria-controls={`panel-${value}`}>
            <Icon />
            {children}
            {unsaved ? <span className="h-2 w-2 rounded-full bg-amber-500" title="Unsaved changes"><span className="sr-only">(unsaved changes)</span></span> : null}
        </TabsTrigger>
    );
}

const Failed = ({ error, retry }: Pick<ThemeDesign, 'error' | 'retry'>) => (
    <Card className="mx-auto mt-6 max-w-md space-y-3 p-6 text-center" role="alert">
        <p className="font-semibold">The design could not be loaded.</p>
        <p className="text-sm text-muted-foreground">{apiMessage(error, 'Check your connection and try again.')}</p>
        <Button type="button" onClick={retry}>Try again</Button>
    </Card>
);

/** Saves the first design of a theme: a new one, or into a design that was never filled. */
function useSaveFirstDesign(theme: HomeScreenTemplate, design: AppStudioDesign | null) {
    const add = useAddThemeDesign();
    const fill = useReplaceDesign();
    return async (json: { text: string; check: { design: unknown } | null }) => {
        if (!design) return add(theme.id, json.text);
        try {
            await fill(design.id, json.check!.design);
        } catch (e) {
            throw new Error(apiMessage(e, 'The design could not be saved. Try again.'));
        }
    };
}

/** Content, right side, for a theme made from a JSON. */
function DesignCard({ theme, saved, studioDirty, onDirty, onReplaced, onAssets }: {
    theme: HomeScreenTemplate;
    saved: ThemeDesign;
    studioDirty: boolean;
    onDirty: (dirty: boolean) => void;
    onReplaced: () => void;
    onAssets: () => void;
}) {
    const { data: catalog } = useAppStudioCatalog();
    const { design, none, error, retry } = saved;
    const saveFirst = useSaveFirstDesign(theme, design);
    if (error) return <Failed error={error} retry={retry} />;
    if (design?.draft) {
        return (
            <div className="space-y-4">
                {catalog ? (
                    <ThemeAssets
                        look={draftLook(design.draft, catalog)}
                        note={studioDirty ? 'As last saved. App Studio has changes that are not saved yet.' : undefined}
                        action={<Button type="button" variant="outline" className="w-full" onClick={onAssets}>Change in App Studio</Button>}
                    />
                ) : null}
                <ReplaceDesign design={design} draft={design.draft} name={theme.name} studioDirty={studioDirty} onDirty={onDirty} onReplaced={onReplaced} />
            </div>
        );
    }
    if (none || design) return <AddDesign onDirty={onDirty} onSave={saveFirst} />;
    return <Card className="p-6 text-center text-sm text-muted-foreground" role="status">Loading the design…</Card>;
}

function StudioPanel({ theme, saved, active, showLook, onDirty, saveRef, back }: {
    theme: HomeScreenTemplate;
    saved: ThemeDesign;
    active: boolean;
    showLook: number;
    onDirty: (dirty: boolean) => void;
    saveRef: React.RefObject<(() => Promise<boolean>) | null>;
    back: { label: string; go: () => void };
}) {
    const { design, none, error, retry } = saved;
    const { data: catalog, error: catalogError, refetch } = useAppStudioCatalog();
    const saveFirst = useSaveFirstDesign(theme, design);
    const syncName = useSyncDesignName(theme.id);

    if (isMultiTheme(theme) && !isStudioTheme(theme)) {
        return (
            <Card className="mx-auto mt-6 max-w-md space-y-2 p-6 text-center">
                <p className="font-semibold">This Multi Day theme is not in App Studio</p>
                <p className="text-sm text-muted-foreground">Its day designs are part of the mobile app. Edit its details and day pictures in the Content tab.</p>
            </Card>
        );
    }
    if (error) return <Failed error={error} retry={retry} />;
    if (none || (design && !design.draft)) {
        return (
            <div className="pt-6">
                <AddDesign
                    note={isStudioTheme(theme) ? undefined : `Guests keep seeing the current app look of ${theme.theme_code ?? 'this theme'} until a design saved here is published.`}
                    onDirty={onDirty}
                    onSave={saveFirst}
                />
            </div>
        );
    }
    // A failed background refetch keeps the catalogue already loaded: the builder stays open.
    if (catalogError && !catalog) return <Failed error={catalogError} retry={() => void refetch()} />;
    if (!design?.draft || !catalog) return <Loading />;
    return (
        <Builder
            key={design.id}
            design={design}
            draft={design.draft}
            catalog={catalog}
            theme={theme}
            onSyncName={syncName}
            active={active}
            showLook={showLook}
            onDirty={onDirty}
            saveRef={saveRef}
            back={back}
            // The top bar and the row of tabs are above it.
            height="calc(100dvh - 64px - 57px)"
        />
    );
}
