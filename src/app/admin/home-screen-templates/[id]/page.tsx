'use client';

/** Action menu → View Details (design 01_View Details). */

import { useRouter } from 'next/navigation';
import {
    Pencil, CalendarDays, Users, Download, Hash, Type, Layers, ListOrdered, CircleCheck, Star, Clock, History, Smartphone,
} from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DayScreens, DefaultPill, InfoRow, StatusPill, ThemeCodeChip, ThemePhone, ThemeTypePill,
    formatDateTime, formatSize, isActiveTheme, isDefaultTheme, isMultiTheme, editThemeHref, themeRoutes, useImageSize, isStudioTheme, needsPublish, NEEDS_PUBLISH_NOTE, themeCategory,
} from '../_components/theme-ui';
import { BackToThemes, ThemePage } from '../_components/theme-page';
import { ThemeAssets, draftLook, publishedLook } from '../../app-studio/_components/theme-assets';
import { useAppStudioCatalog, useAppStudioDesign } from '@/hooks/use-app-studio';
import type { HomeScreenTemplate } from '@/hooks/use-home-screen-templates';

export default function ThemeDetailsPage() {
    return <ThemePage>{(t) => <Details theme={t} />}</ThemePage>;
}

/** What guests see now; before the first publish, the draft. */
function Assets({ theme, designId }: { theme: HomeScreenTemplate; designId: number }) {
    const router = useRouter();
    const { data: design } = useAppStudioDesign(designId);
    const { data: catalog } = useAppStudioCatalog();
    const live = design?.published ? publishedLook(design.published) : null;
    const look = live ?? (design?.draft && catalog ? draftLook(design.draft, catalog) : null);
    if (!design || !look) return null;
    return (
        <ThemeAssets
            look={look}
            note={live && design.has_unpublished_changes ? 'As published. App Studio has newer changes that guests do not see yet.' : undefined}
            action={(
                <Button type="button" variant="outline" className="w-full" onClick={() => router.push(`${themeRoutes.edit(theme.id, 'details', 'studio')}&new=1`)}>
                    Change in App Studio
                </Button>
            )}
        />
    );
}

function Details({ theme: t }: { theme: HomeScreenTemplate }) {
    const router = useRouter();
    const size = useImageSize(t.image_url);
    const ext = (t.image_name || t.image_url || '').split('?')[0].split('.').pop()?.toUpperCase() || '—';

    return (
        <>
            <PageHeader
                title="Theme Details"
                description="View complete information about the mobile app home screen theme."
                action={
                    <>
                        <BackToThemes />
                        <Button type="button" onClick={() => router.push(editThemeHref(t, 'details'))}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit Theme
                        </Button>
                    </>
                }
            />

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                <Card className="grid min-w-0 grid-cols-1 gap-6 p-5 md:grid-cols-[auto_minmax(0,1fr)]">
                    <div className="flex justify-center">
                        <ThemePhone src={t.image_url} size={250} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="break-words text-2xl font-bold">{t.name}</h2>
                            <ThemeCodeChip code={t.theme_code} className="text-sm" />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <StatusPill active={isActiveTheme(t)} pending={Number(t.is_active) === 2} />
                            {isDefaultTheme(t) ? <DefaultPill /> : null}
                            <ThemeTypePill theme={t} />
                            {t.eventCategory ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                                    <Layers className="h-3 w-3" />
                                    {t.eventCategory.name}
                                </span>
                            ) : null}
                        </div>

                        {t.description ? (
                            <div className="mt-4 rounded-lg bg-muted/50 p-3">
                                <p className="text-sm font-bold">Description</p>
                                <p className="mt-1 break-words text-sm text-muted-foreground">{t.description}</p>
                            </div>
                        ) : null}

                        <div className="mt-4 rounded-lg border border-border px-4 py-2">
                            <p className="py-2 text-sm font-bold">Theme Information</p>
                            <InfoRow icon={Hash} label="Theme ID">{t.theme_code ?? '—'}</InfoRow>
                            <InfoRow icon={Type} label="Theme Name">{t.name}</InfoRow>
                            <InfoRow icon={Smartphone} label="Theme Type">
                                {isMultiTheme(t) ? `Multi Day (${t.day_images.length} day previews)` : 'Single Day'}
                            </InfoRow>
                            <InfoRow icon={Layers} label="Event Category">{themeCategory(t)}</InfoRow>
                            <InfoRow icon={ListOrdered} label="Display Order">{t.sort_order}</InfoRow>
                            <InfoRow icon={CircleCheck} label="Status"><StatusPill active={isActiveTheme(t)} pending={Number(t.is_active) === 2} /></InfoRow>
                            <InfoRow icon={Star} label="Default Theme">
                                {isDefaultTheme(t) ? `Yes (for ${themeCategory(t)})` : 'No'}
                            </InfoRow>
                            <InfoRow icon={Users} label="Organizer Selection">{Number(t.show_to_organizer) === 1 ? 'Shown' : 'Hidden'}</InfoRow>
                            <InfoRow icon={Clock} label="Created On">{formatDateTime(t.created_at)}</InfoRow>
                            <InfoRow icon={History} label="Last Updated">{formatDateTime(t.updated_at)}</InfoRow>
                        </div>
                    </div>
                </Card>

                <div className="min-w-0 space-y-4">
                    {isMultiTheme(t) ? (
                        <Card className="p-4">
                            <p className="rounded-lg bg-primary/5 px-3 py-2 text-base font-bold">Day Preview Images</p>
                            <p className="mt-2 text-xs text-muted-foreground">An event uses as many days as it runs (a 3-day event shows Days 1–3).</p>
                            <div className="mt-3"><DayScreens days={t.day_images} size={72} /></div>
                        </Card>
                    ) : null}
                    <Card className="p-4">
                        <p className="rounded-lg bg-primary/5 px-3 py-2 text-base font-bold">Usage Summary</p>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                            {[
                                { icon: CalendarDays, label: 'Assigned Events', value: t.assigned_events ?? 0 },
                                { icon: Users, label: 'Organizers', value: t.organizers ?? 0 },
                            ].map((s) => (
                                <div key={s.label} className="rounded-lg border border-border p-3 text-center">
                                    <s.icon className="mx-auto h-5 w-5 text-primary" />
                                    <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
                                    <p className="text-2xl font-bold">{s.value}</p>
                                </div>
                            ))}
                        </div>
                        <Button type="button" variant="outline" className="mt-3 w-full" onClick={() => router.push(themeRoutes.events(t.id))}>
                            View Assigned Events
                        </Button>
                    </Card>

                    {isStudioTheme(t) && t.app_studio_theme_id ? <Assets theme={t} designId={t.app_studio_theme_id} /> : null}
                    {isStudioTheme(t) ? (
                        <Card className="p-4">
                            <p className="rounded-lg bg-primary/5 px-3 py-2 text-base font-bold">App Studio Design</p>
                            <p className="mt-3 text-sm text-muted-foreground">{needsPublish(t) ? NEEDS_PUBLISH_NOTE : 'Guests of the events with this theme see its published App Studio design in the app.'}</p>
                            <Button type="button" variant="outline" className="mt-3 w-full" onClick={() => router.push(themeRoutes.preview(t.id))}>
                                <Smartphone className="mr-2 h-4 w-4" />
                                Preview Theme
                            </Button>
                        </Card>
                    ) : null}
                    {isStudioTheme(t) && !t.image_url ? null : <Card className="p-4">
                        <p className="rounded-lg bg-primary/5 px-3 py-2 text-base font-bold">Theme Screenshot</p>
                        <div className="mt-3 flex gap-4">
                            <ThemePhone src={t.image_url} size={90} />
                            <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                                <p className="flex gap-2"><span className="w-20 shrink-0 text-muted-foreground">File Name</span><span className="min-w-0 break-all font-medium">{t.image_name || '—'}</span></p>
                                <p className="flex gap-2"><span className="w-20 shrink-0 text-muted-foreground">Format</span><span className="font-medium">{ext}</span></p>
                                <p className="flex gap-2"><span className="w-20 shrink-0 text-muted-foreground">Resolution</span><span className="font-medium">{size ? `${size.w} × ${size.h}` : '—'}</span></p>
                                <p className="flex gap-2"><span className="w-20 shrink-0 text-muted-foreground">File Size</span><span className="font-medium">{formatSize(t.image_size)}</span></p>
                                {t.image_url ? (
                                    <Button asChild variant="outline" size="sm" className="mt-2">
                                        <a href={t.image_url} target="_blank" rel="noreferrer" download={t.image_name || undefined}>
                                            <Download className="mr-2 h-4 w-4" />
                                            Download
                                        </a>
                                    </Button>
                                ) : null}
                            </div>
                        </div>
                    </Card>}
                </div>
            </div>
        </>
    );
}
