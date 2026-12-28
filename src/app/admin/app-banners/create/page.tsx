'use client';

import { PermissionGuard } from '@/components/guards/permission-guard';
import { BannerForm } from '../_components/banner-form';

export default function CreateAdPage() {
    return <PermissionGuard permission="app_banners.create"><BannerForm /></PermissionGuard>;
}
