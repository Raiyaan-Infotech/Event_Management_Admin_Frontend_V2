'use client';

/**
 * One App Studio design by its own id. The design of a Home Screen Theme is edited in the App
 * Studio tab of Edit Theme, so its link goes there; this page is for a design without a theme.
 */

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { apiMessage, useAppStudioCatalog, useAppStudioDesign, useReplaceDesign } from '@/hooks/use-app-studio';
import { useLeaveGuard } from '@/components/common/use-leave-guard';
import { AddDesign } from '../../home-screen-templates/_components/add-design';
import { themeRoutes, type EditOrigin } from '../../home-screen-templates/_components/theme-ui';

const Loading = () => (
    <div className="flex h-[60vh] items-center justify-center gap-2 text-muted-foreground" role="status">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Loading App Studio…
    </div>
);
const Builder = dynamic(() => import('../_components/builder'), { ssr: false, loading: Loading });
const LIST = '/admin/app-studio';

export default function AppStudioBuilderPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const id = Number(params.id) || null;
    const { data: design, isError: designFailed, error: designError, isFetchedAfterMount } = useAppStudioDesign(id);
    const { data: catalog, isError: catalogFailed, error: catalogError } = useAppStudioCatalog();
    const replace = useReplaceDesign();
    const [dirty, setDirty] = useState(false);
    const save = useRef<(() => Promise<boolean>) | null>(null);
    const { leave, popup } = useLeaveGuard({
        dirty,
        message: 'You have changes that are not saved.',
        onSave: design?.draft ? async () => save.current!() : undefined,
        saveLabel: 'Save draft and leave',
    });

    const from = useSearchParams().get('from');
    const home = design?.home_theme?.id;
    const target = !id ? themeRoutes.list : home ? themeRoutes.edit(home, (from as EditOrigin | null) ?? 'studio', 'studio') : null;
    useEffect(() => { if (target) router.replace(target); }, [target, router]);
    if (target) return <Loading />;

    // A failed background refetch keeps what is loaded: the builder stays open.
    if ((designFailed && !design) || (catalogFailed && !catalog)) {
        return (
            <Card className="mx-auto mt-10 max-w-md space-y-3 p-6 text-center">
                <p className="font-semibold">This theme could not be opened.</p>
                <p className="text-sm text-muted-foreground">{apiMessage(designError ?? catalogError, 'It may have been deleted.')}</p>
                <Button onClick={() => router.push(LIST)}>Back to App Studio</Button>
            </Card>
        );
    }
    if (!design || !catalog || !isFetchedAfterMount) return <Loading />;

    return (
        <>
            {design.draft ? (
                <div className="-mt-3 sm:-mt-4 md:-mt-5">
                    <Builder
                        key={design.id}
                        design={design}
                        draft={design.draft}
                        catalog={catalog}
                        back={{ label: 'Back to App Studio', go: () => leave(LIST) }}
                        onDirty={setDirty}
                        saveRef={save}
                        height="calc(100dvh - 64px)"
                    />
                </div>
            ) : (
                <>
                    <PageHeader title={design.name} action={<Button type="button" variant="outline" onClick={() => leave(LIST)}>Back to App Studio</Button>} />
                    <AddDesign
                        onDirty={setDirty}
                        onSave={async (json) => {
                            try {
                                await replace(design.id, json.check!.design);
                            } catch (e) {
                                throw new Error(apiMessage(e, 'The design could not be saved. Try again.'));
                            }
                        }}
                    />
                </>
            )}
            {popup}
        </>
    );
}
