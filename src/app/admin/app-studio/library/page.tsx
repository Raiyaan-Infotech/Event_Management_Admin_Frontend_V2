'use client';

/**
 * Admin → App Studio → Library (2026-12-22): what App Studio themes are built from.
 * One page: the project library ZIP (no ?tab), then what themes can choose from
 * (?tab=fonts | icons | colours | components).
 */

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { StudioNav, type StudioSection } from '../_components/studio-nav';

const loading = () => <Skeleton className="h-64 w-full rounded-xl" />;
const PANELS: Record<Exclude<StudioSection, 'themes'>, React.ComponentType> = {
    project: dynamic(() => import('./_components/project-panel'), { loading }),
    fonts: dynamic(() => import('./_components/fonts-panel'), { loading }),
    icons: dynamic(() => import('./_components/icons-panel'), { loading }),
    colours: dynamic(() => import('./_components/colours-panel'), { loading }),
    components: dynamic(() => import('./_components/components-panel'), { loading }),
};

function Library() {
    const raw = useSearchParams().get('tab');
    const tab = raw && Object.hasOwn(PANELS, raw) ? (raw as keyof typeof PANELS) : 'project';
    const Panel = PANELS[tab];
    return (
        <>
            <StudioNav current={tab} />
            <Panel />
        </>
    );
}

export default function AppStudioLibraryPage() {
    return <Suspense fallback={loading()}><Library /></Suspense>;
}
