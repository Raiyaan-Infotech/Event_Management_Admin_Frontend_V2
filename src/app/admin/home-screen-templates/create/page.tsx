'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageLoader } from '@/components/common/page-loader';
import { CreateThemeForm } from '../_components/create-theme-form';
import { themeRoutes } from '../_components/theme-ui';

/** Create Theme. An old `?id=` link (the details form was here) goes to Edit Theme. */
function Content() {
    const router = useRouter();
    const editId = Number(useSearchParams().get('id')) || null;
    useEffect(() => { if (editId) router.replace(themeRoutes.edit(editId)); }, [editId, router]);
    return editId ? <PageLoader open /> : <CreateThemeForm />;
}

// useSearchParams needs a Suspense boundary or the route fails to prerender.
export default function HomeScreenTemplateCreatePage() {
    return (
        <Suspense fallback={null}>
            <Content />
        </Suspense>
    );
}
