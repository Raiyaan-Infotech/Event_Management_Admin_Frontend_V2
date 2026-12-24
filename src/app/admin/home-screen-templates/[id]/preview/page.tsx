'use client';

/**
 * Action menu → Preview Theme (design 03_Theme Preview): the screenshot of a theme with a
 * look coded in the app, or the drawn design of a theme made in App Studio. The arrows move
 * to the previous / next theme in display order.
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Layers, CircleCheck, Star, CalendarDays, Clock, Pencil, Smartphone } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useHomeScreenTemplates, type HomeScreenTemplate } from '@/hooks/use-home-screen-templates';
import {
    InfoRow, StatusPill, ThemeCodeChip, ThemePhone, ThemeTypePill, formatDateTime, isActiveTheme, isDefaultTheme, isMultiTheme, isStudioTheme, themeCategory, themeRoutes,
} from '../../_components/theme-ui';
import { BackToThemes, ThemePage } from '../../_components/theme-page';

// The builder's drawing code, loaded only for a theme made in App Studio.
const DesignPreview = dynamic(() => import('../../../app-studio/_components/design-preview'), { ssr: false });

export default function ThemePreviewPage() {
    return <ThemePage>{(t) => <Preview key={t.id} theme={t} />}</ThemePage>;
}

function Preview({ theme: t }: { theme: HomeScreenTemplate }) {
    const router = useRouter();
    const { data } = useHomeScreenTemplates({ limit: 100, sort_by: 'sort_order', sort_order: 'ASC' });
    const all = data?.data ?? [];
    const index = all.findIndex((x) => x.id === t.id);
    const prev = index > 0 ? all[index - 1] : null;
    const next = index >= 0 && index < all.length - 1 ? all[index + 1] : null;
    // Multi Day: the day the phone shows (Day 1 first). The page remounts per theme.
    const [day, setDay] = useState(1);
    const multi = isMultiTheme(t);
    const shown = multi ? (t.day_images.find((d) => d.day === day)?.image_url ?? t.image_url) : t.image_url;

    const Arrow = ({ to, dir }: { to: HomeScreenTemplate | null; dir: 'prev' | 'next' }) => (
        <button
            type="button"
            disabled={!to}
            onClick={() => to && router.replace(themeRoutes.preview(to.id))}
            aria-label={dir === 'prev' ? 'Previous theme' : 'Next theme'}
            title={to ? to.name : undefined}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-card shadow-sm hover:bg-muted disabled:opacity-40"
        >
            {dir === 'prev' ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
        </button>
    );

    return (
        <>
            <PageHeader
                title="Preview Theme"
                description="Preview the mobile app home screen theme design."
                action={<BackToThemes />}
            />
            <Card className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <div className="flex flex-col items-center lg:border-r lg:border-border">
                    <div className="flex items-center gap-6 sm:gap-12">
                        <Arrow to={prev} dir="prev" />
                        {isStudioTheme(t) ? <DesignPreview designId={t.app_studio_theme_id} /> : <ThemePhone key={`${t.id}-${day}`} src={shown} size={300} />}
                        <Arrow to={next} dir="next" />
                    </div>
                    {/* A drawn design has its own list of days above the phone. */}
                    {multi && !isStudioTheme(t) ? (
                        <div className="mt-4 flex flex-wrap justify-center gap-1.5" role="tablist" aria-label="Event day">
                            {t.day_images.map((d) => (
                                <button
                                    key={d.day}
                                    type="button"
                                    role="tab"
                                    aria-selected={day === d.day}
                                    onClick={() => setDay(d.day)}
                                    className={cn('rounded-full px-3 py-1 text-xs font-semibold', day === d.day ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/70')}
                                >
                                    Day {d.day}
                                </button>
                            ))}
                        </div>
                    ) : null}
                    {all.length > 1 ? (
                        <div className="mt-5 flex flex-wrap justify-center gap-1.5">
                            {all.map((x) => (
                                <button
                                    key={x.id}
                                    type="button"
                                    onClick={() => router.replace(themeRoutes.preview(x.id))}
                                    aria-label={x.name}
                                    title={x.name}
                                    className={cn('h-2.5 w-2.5 rounded-full', x.id === t.id ? 'bg-primary' : 'bg-muted-foreground/30')}
                                />
                            ))}
                        </div>
                    ) : null}
                </div>

                <div className="min-w-0">
                    <div className="flex items-center gap-4">
                        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                            <Smartphone className="h-8 w-8" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="break-words text-xl font-bold">{t.name}</h2>
                            <ThemeCodeChip code={t.theme_code} className="mt-1 text-sm" />
                        </div>
                    </div>
                    <div className="mt-5">
                        <InfoRow icon={Smartphone} label="Theme Type"><ThemeTypePill theme={t} /></InfoRow>
                        <InfoRow icon={Layers} label="Event Category">{themeCategory(t)}</InfoRow>
                        <InfoRow icon={CircleCheck} label="Status"><StatusPill active={isActiveTheme(t)} pending={Number(t.is_active) === 2} /></InfoRow>
                        <InfoRow icon={Star} label="Default Theme">
                            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-primary">{isDefaultTheme(t) ? 'Yes' : 'No'}</span>
                        </InfoRow>
                        <InfoRow icon={CalendarDays} label="Assigned Events">
                            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-primary">{t.assigned_events ?? 0}</span>
                        </InfoRow>
                        <InfoRow icon={Clock} label="Created On">{formatDateTime(t.created_at)}</InfoRow>
                        <InfoRow icon={Pencil} label="Last Updated">{formatDateTime(t.updated_at)}</InfoRow>
                    </div>
                    {t.description ? (
                        <div className="mt-5 border-t border-border pt-4">
                            <p className="text-base font-bold">Description</p>
                            <p className="mt-2 break-words rounded-lg bg-muted/50 p-3 text-sm">{t.description}</p>
                        </div>
                    ) : null}
                </div>
            </Card>
        </>
    );
}
