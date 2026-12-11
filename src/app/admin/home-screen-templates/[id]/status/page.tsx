'use client';

/** Action menu → Activate / Deactivate (design 07). Existing events keep the theme either way. */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Layers, Power, RefreshCw, Info } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { PageLoader } from '@/components/common/page-loader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useUpdateHomeScreenTemplateStatus, type HomeScreenTemplate } from '@/hooks/use-home-screen-templates';
import { InfoRow, StatusPill, ThemePhone, isActiveTheme, isDefaultTheme, themeRoutes } from '../../_components/theme-ui';
import { ThemePage } from '../../_components/theme-page';

export default function ThemeStatusPage() {
    return <ThemePage>{(t) => <StatusChange theme={t} />}</ThemePage>;
}

function StatusChange({ theme: t }: { theme: HomeScreenTemplate }) {
    const router = useRouter();
    const active = isActiveTheme(t);
    // The category's default theme must stay active (the server refuses it too):
    // set another theme as default first.
    const lockedOn = active && isDefaultTheme(t);
    // Pre-select the change (an active theme → Deactivate), unless it is locked.
    const [target, setTarget] = useState<boolean>(lockedOn ? true : !active);
    const update = useUpdateHomeScreenTemplateStatus(() => router.push(themeRoutes.list));
    const used = t.assigned_events ?? 0;

    const options = [
        { value: false, title: 'Deactivate Theme', text: 'The theme will be hidden from new event selections.' },
        { value: true, title: 'Activate Theme', text: 'The theme will be available for Organizer selection.' },
    ];

    return (
        <>
            <PageLoader open={update.isPending} />
            <PageHeader
                icon={<Power className="h-5 w-5" />}
                title="Activate / Deactivate Theme"
                description="Change the status of a theme. Inactive themes are hidden from the Organizer's theme selection list."
            />
            <Card className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="flex justify-center"><ThemePhone src={t.image_url} size={220} /></div>

                <div className="min-w-0 rounded-xl border border-border">
                    <p className="flex items-center gap-2.5 rounded-t-xl bg-primary/5 px-4 py-3 text-base font-bold"><Layers className="h-5 w-5 text-primary" />Theme Information</p>
                    <div className="px-4 py-2">
                        <InfoRow label="Theme ID">{t.theme_code ?? '—'}</InfoRow>
                        <InfoRow label="Theme Name">{t.name}</InfoRow>
                        <InfoRow label="Event Category">{t.eventCategory?.name ?? '—'}</InfoRow>
                        <InfoRow label="Current Status"><StatusPill active={active} pending={Number(t.is_active) === 2} /></InfoRow>
                        <InfoRow label="Assigned Events"><span className="rounded-md bg-primary/10 px-2 py-0.5 text-primary">{used}</span></InfoRow>
                    </div>
                </div>

                <div className="min-w-0 rounded-xl border border-border p-4">
                    <p className="flex items-center gap-2 text-base font-bold"><RefreshCw className="h-5 w-5 text-primary" />Change Status</p>
                    <div className="mt-3 space-y-3" role="radiogroup" aria-label="Change Status">
                        {options.map((o) => {
                            const on = target === o.value;
                            const isCurrent = active === o.value;
                            const blocked = lockedOn && o.value === false;
                            return (
                                <button
                                    key={o.title}
                                    type="button"
                                    role="radio"
                                    aria-checked={on}
                                    disabled={isCurrent || blocked}
                                    onClick={() => setTarget(o.value)}
                                    className={cn(
                                        'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50',
                                        on ? 'border-emerald-500 bg-emerald-500/10' : 'border-border',
                                    )}
                                >
                                    <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-emerald-600' : 'border-muted-foreground/50')}>
                                        {on ? <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> : null}
                                    </span>
                                    <span>
                                        <span className="block text-sm font-bold">{o.title}{isCurrent ? ' (current)' : ''}</span>
                                        <span className="block text-xs text-muted-foreground">
                                            {blocked ? 'This is the default theme for its category. Set another theme as default first.' : o.text}
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <div className="mt-4 flex gap-3 rounded-lg bg-amber-400/10 p-3">
                        <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                        <div className="text-xs">
                            <p className="text-sm font-bold">Note:</p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                <li>This will not affect the {used} existing event{used === 1 ? '' : 's'} using this theme.</li>
                                <li>Guests of those events continue to see this theme in the app.</li>
                                <li>You can {target ? 'deactivate' : 'reactivate'} the theme at any time.</li>
                            </ul>
                        </div>
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => router.push(themeRoutes.list)}>Cancel</Button>
                        <Button type="button" disabled={target === active || update.isPending} onClick={() => update.mutate({ id: t.id, is_active: target })}>
                            <Power className="mr-2 h-4 w-4" />
                            Update Status
                        </Button>
                    </div>
                </div>
            </Card>
        </>
    );
}
