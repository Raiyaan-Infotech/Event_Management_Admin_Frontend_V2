'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageLoader } from '@/components/common/page-loader';
import { PermissionGuard } from '@/components/guards/permission-guard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAppBanner } from '@/hooks/use-app-banners';
import { BannerForm } from '../../_components/banner-form';

export default function EditAdPage() {
    return <PermissionGuard permission="app_banners.edit"><Edit /></PermissionGuard>;
}

function Edit() {
    const { data, isError } = useAppBanner(Number(useParams<{ id: string }>().id) || null);
    if (isError) {
        return (
            <Card className="mt-6 flex flex-col items-center gap-3 p-10 text-center text-sm text-muted-foreground">
                This ad could not be opened. It may have been deleted.
                <Button asChild variant="outline"><Link href="/admin/app-banners">Back to Ad Management</Link></Button>
            </Card>
        );
    }
    return data ? <BannerForm key={data.id} ad={data} /> : <PageLoader open />;
}
