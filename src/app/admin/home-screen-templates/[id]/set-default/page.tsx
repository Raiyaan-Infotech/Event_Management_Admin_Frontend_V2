'use client';

/** Action menu → Set as Default (design 05). One default theme per event category. */

import { useRouter } from 'next/navigation';
import { ArrowLeft, Crown, Hash, Info, Layers, Star, CalendarDays, Clock, Home } from 'lucide-react';
import { PageLoader } from '@/components/common/page-loader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    useHomeScreenTemplates, useSetDefaultHomeScreenTemplate, type HomeScreenTemplate,
} from '@/hooks/use-home-screen-templates';
import { InfoRow, ThemeCodeChip, ThemePhone, formatDateTime, isActiveTheme, isDefaultTheme, themeRoutes, needsPublish, NEEDS_PUBLISH_NOTE, themeCategory } from '../../_components/theme-ui';
import { ThemePage } from '../../_components/theme-page';

export default function SetDefaultPage() {
    return <ThemePage>{(t) => <SetDefault theme={t} />}</ThemePage>;
}

function SetDefault({ theme: t }: { theme: HomeScreenTemplate }) {
    const router = useRouter();
    const already = isDefaultTheme(t);
    // The category's current default (if another theme holds it).
    const { data } = useHomeScreenTemplates(
        t.event_category_id ? { event_category_id: t.event_category_id, limit: 100 } : undefined,
    );
    const current = (data?.data ?? []).find((x) => isDefaultTheme(x) && x.id !== t.id && x.event_category_id === t.event_category_id) ?? null;
    const setDefault = useSetDefaultHomeScreenTemplate(() => router.push(themeRoutes.list));
    const category = themeCategory(t);

    return (
        <>
            <PageLoader open={setDefault.isPending} />
            <div className="flex items-center gap-4 py-4">
                <Button type="button" variant="outline" size="icon" className="h-11 w-11" onClick={() => router.back()} aria-label="Back">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h1 className="text-2xl font-bold">Set as Default Theme</h1>
                    <p className="text-sm text-muted-foreground">Make this theme the default for a specific event category.</p>
                </div>
            </div>

            <Card className="grid grid-cols-1 items-center gap-6 p-6 md:grid-cols-[auto_minmax(0,1fr)] xl:grid-cols-[auto_minmax(0,1fr)_auto]">
                <div className="flex justify-center"><ThemePhone src={t.image_url} size={190} /></div>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <h2 className="break-words text-xl font-bold">{t.name}</h2>
                        <ThemeCodeChip code={t.theme_code} className="text-sm" />
                    </div>
                    <div className="mt-3 max-w-lg">
                        <InfoRow icon={Layers} label="Event Category">{themeCategory(t)}</InfoRow>
                        <InfoRow icon={Hash} label="Theme ID">{t.theme_code ?? '—'}</InfoRow>
                        <InfoRow icon={Star} label="Current Default">
                            {already ? (
                                <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-600">This theme</span>
                            ) : current ? (
                                <span>{current.name} ({current.theme_code})</span>
                            ) : (
                                <span className="rounded-md bg-destructive/10 px-2 py-0.5 text-destructive">Not Set</span>
                            )}
                        </InfoRow>
                        <InfoRow icon={CalendarDays} label="Assigned Events">{t.assigned_events ?? 0} Events</InfoRow>
                        <InfoRow icon={Clock} label="Created On">{formatDateTime(t.created_at)}</InfoRow>
                    </div>
                </div>
                <div className="hidden flex-col items-center gap-3 px-8 xl:flex">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10"><Crown className="h-8 w-8 text-amber-500" /></span>
                    <span className="flex h-32 w-20 items-center justify-center rounded-2xl border-4 border-primary bg-primary/5"><Home className="h-8 w-8 text-primary" /></span>
                </div>
            </Card>

            <Card className="mt-4 grid grid-cols-1 gap-6 bg-primary/5 p-6 md:grid-cols-[auto_minmax(0,1fr)]">
                <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-400/20 md:border-r md:border-border">
                    <Star className="h-10 w-10 fill-amber-400 text-amber-400" />
                </span>
                <div className="min-w-0">
                    <p className="text-xl font-bold">{already ? 'Already the Default Theme' : 'Set as Default Theme?'}</p>
                    <p className="mt-1 text-sm">This theme will be used as the default home screen for all new events created under:</p>
                    <span className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">
                        <Layers className="h-4 w-4" />
                        {category}
                    </span>
                    <div className="mt-4 flex gap-3 rounded-lg bg-card p-4">
                        <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                        <ul className="list-disc space-y-1 pl-4 text-sm">
                            <li>New events of this category automatically use this theme when the organizer does not pick one.</li>
                            <li>Existing events will not be changed.</li>
                            {!t.event_category_id ? <li>It replaces the default theme of every category. A category can get its own default again later.</li> : null}
                            {current ? <li>{current.name} ({current.theme_code}) will no longer be the default.</li> : null}
                            <li>You can change the default theme at any time.</li>
                            {needsPublish(t) ? <li className="font-semibold text-destructive">{NEEDS_PUBLISH_NOTE}</li> : null}
                            {!already && !isActiveTheme(t) ? (
                                <li className="font-semibold text-destructive">This theme is inactive. Activate it before setting it as default.</li>
                            ) : null}
                        </ul>
                    </div>
                </div>
            </Card>

            <div className="mt-4 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => router.push(themeRoutes.list)}>Cancel</Button>
                <Button type="button" onClick={() => setDefault.mutate(t.id)} disabled={already || needsPublish(t) || setDefault.isPending || !isActiveTheme(t)}>
                    <Star className="mr-2 h-4 w-4" />
                    Set as Default
                </Button>
            </div>
        </>
    );
}
