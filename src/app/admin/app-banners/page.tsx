'use client';

/** Ad Management (2026-12-28): the ads in the mobile app's Home carousel, in the order shown. */

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { DeleteDialog } from '@/components/common/delete-dialog';
import { PageHeader } from '@/components/common/page-header';
import { PermissionGuard } from '@/components/guards/permission-guard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { usePermissionCheck } from '@/hooks';
import { useAppBanners, useAppBannerStatus, useDeleteAppBanner, useReorderAppBanners, TRANSITIONS, type AppBanner } from '@/hooks/use-app-banners';
import { BannerPreview } from './_components/banner-preview';

const nameOf = (b: AppBanner) => (b.type === 'text' && b.title ? b.title : 'Image ad');

export default function AdManagementPage() {
    return <PermissionGuard permission="app_banners.view"><Ads /></PermissionGuard>;
}

function Ads() {
    const { hasPermission } = usePermissionCheck();
    const canEdit = hasPermission('app_banners.edit');
    const { data, isLoading, isError, refetch } = useAppBanners();
    const status = useAppBannerStatus();
    const reorder = useReorderAppBanners();
    const remove = useDeleteAppBanner();
    const [deleting, setDeleting] = useState<AppBanner | null>(null);

    const ads = data ?? [];
    const move = (from: number, to: number) => {
        const ids = ads.map((a) => a.id);
        ids.splice(to, 0, ...ids.splice(from, 1));
        reorder.mutate(ids);
    };

    return (
        <>
            <PageHeader
                title="Ad Management"
                description="Ads on the Home page of the mobile app. They change one after another, in the order below, each with its own transition. With no active ad, the app shows its own banner."
                action={hasPermission('app_banners.create') ? (
                    <Button asChild><Link href="/admin/app-banners/create"><Plus className="mr-2 h-4 w-4" />Create Ad</Link></Button>
                ) : undefined}
            />
            {isLoading ? (
                <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}</div>
            ) : isError ? (
                <Card className="flex flex-col items-center gap-3 p-10 text-center text-sm text-muted-foreground">
                    The ads could not be loaded.
                    <Button type="button" variant="outline" onClick={() => void refetch()}>Try again</Button>
                </Card>
            ) : ads.length === 0 ? (
                <Card className="p-10 text-center text-sm text-muted-foreground">No ads yet. Create one to show it on the app&apos;s Home page.</Card>
            ) : (
                <ol className="space-y-3">
                    {ads.map((ad, i) => {
                        const pending = ad.is_active === 2;
                        return (
                            <li key={ad.id}>
                                <Card className="flex flex-wrap items-center gap-4 p-3 sm:p-4">
                                    <div className="flex items-center gap-2">
                                        {canEdit ? (
                                            <div className="flex flex-col">
                                                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i === 0 || reorder.isPending} onClick={() => move(i, i - 1)} aria-label={`Move ${nameOf(ad)} up`}><ArrowUp className="h-4 w-4" /></Button>
                                                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i === ads.length - 1 || reorder.isPending} onClick={() => move(i, i + 1)} aria-label={`Move ${nameOf(ad)} down`}><ArrowDown className="h-4 w-4" /></Button>
                                            </div>
                                        ) : null}
                                        <BannerPreview banner={ad} width={184} className={ad.is_active === 1 ? undefined : 'opacity-50'} />
                                    </div>
                                    <div className="min-w-[160px] flex-1">
                                        <p className="line-clamp-2 break-words font-semibold">{nameOf(ad)}</p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {ad.type === 'text' ? 'Text ad' : 'Image ad'} · Sort order {ad.sort_order} · Transition: {TRANSITIONS.find(([v]) => v === ad.transition)?.[1] ?? 'Slide'}
                                            {pending || ad.has_pending_approval ? ' · Waiting for approval' : ''}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Switch
                                            checked={ad.is_active === 1}
                                            disabled={!canEdit || pending || status.isPending}
                                            onCheckedChange={(on) => status.mutate({ id: ad.id, is_active: on })}
                                            aria-label={`Show ${nameOf(ad)} in the app`}
                                        />
                                        {canEdit ? (
                                            <Button asChild variant="outline" size="icon"><Link href={`/admin/app-banners/${ad.id}/edit`} aria-label={`Edit ${nameOf(ad)}`}><Pencil className="h-4 w-4" /></Link></Button>
                                        ) : null}
                                        {hasPermission('app_banners.delete') ? (
                                            <Button type="button" variant="outline" size="icon" className="text-destructive" onClick={() => setDeleting(ad)} aria-label={`Delete ${nameOf(ad)}`}><Trash2 className="h-4 w-4" /></Button>
                                        ) : null}
                                    </div>
                                </Card>
                            </li>
                        );
                    })}
                </ol>
            )}
            <DeleteDialog
                open={!!deleting}
                onOpenChange={(open) => { if (!open) setDeleting(null); }}
                title="Delete ad"
                description={deleting ? `Delete ${deleting.type === 'text' ? `"${nameOf(deleting)}"` : 'this image ad'}? The app stops showing it. This cannot be undone.` : ''}
                isDeleting={remove.isPending}
                onConfirm={() => { if (deleting) remove.mutate(deleting.id, { onSettled: () => setDeleting(null) }); }}
            />
        </>
    );
}
