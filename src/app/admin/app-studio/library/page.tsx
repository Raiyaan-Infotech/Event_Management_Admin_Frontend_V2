'use client';

/**
 * Admin → App Studio → Library (2026-12-22): what App Studio themes are built from.
 * Project library (no ?tab): shared by all themes, the ZIP and the components. Theme assets
 * (?tab=fonts | icons | colours): what each theme picks from. The old ?tab=components opens the
 * project library at its components.
 */

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { StudioNav, type StudioSection } from '../_components/studio-nav';

const loading = () => <Skeleton className="h-64 w-full rounded-xl" />;
const PANELS: Record<Exclude<StudioSection, 'themes'>, React.ComponentType<{ atComponents?: boolean }>> = {
    project: dynamic(() => import('./_components/project-panel'), { loading }),
    fonts: dynamic(() => import('./_components/fonts-panel'), { loading }),
    icons: dynamic(() => import('./_components/icons-panel'), { loading }),
    colours: dynamic(() => import('./_components/colours-panel'), { loading }),
};

function Library() {
    const raw = useSearchParams().get('tab');
    const tab = raw && Object.hasOwn(PANELS, raw) ? (raw as keyof typeof PANELS) : 'project';
    const Panel = PANELS[tab];
    return (
        <>
            <StudioNav current={tab} />
            <Panel atComponents={raw === 'components'} />
        </>
    );
}

export default function AppStudioLibraryPage() {
    return <Suspense fallback={loading()}><Library /></Suspense>;
}
