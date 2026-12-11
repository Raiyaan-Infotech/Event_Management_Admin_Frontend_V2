'use client';

/** Loads the theme of a `/admin/home-screen-templates/[id]/...` action page. */

import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageLoader } from '@/components/common/page-loader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useHomeScreenTemplate, type HomeScreenTemplate } from '@/hooks/use-home-screen-templates';
import { themeRoutes } from './theme-ui';

export function ThemePage({ children }: { children: (theme: HomeScreenTemplate) => React.ReactNode }) {
    const router = useRouter();
    const { id } = useParams<{ id: string }>();
    const { data, isLoading } = useHomeScreenTemplate(id);

    if (isLoading) return <PageLoader open />;
    if (!data) {
        return (
            <Card className="mt-6 p-8 text-center">
                <p className="text-sm text-muted-foreground">This theme no longer exists.</p>
                <Button variant="outline" className="mt-4" onClick={() => router.push(themeRoutes.list)}>
                    Back to Themes
                </Button>
            </Card>
        );
    }
    return <>{children(data)}</>;
}

export function BackToThemes({ label = 'Back to Themes' }: { label?: string }) {
    const router = useRouter();
    return (
        <Button type="button" variant="outline" onClick={() => router.push(themeRoutes.list)}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {label}
        </Button>
    );
}
