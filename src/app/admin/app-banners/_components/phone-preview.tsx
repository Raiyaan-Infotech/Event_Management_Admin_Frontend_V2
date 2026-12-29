'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, CalendarCheck, CalendarDays, ChevronRight, Clock, Heart, History, Home, Play, QrCode, Settings, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { BannerDesign, BannerTransition } from '@/hooks/use-app-banners';
import { BannerPreview } from './banner-preview';

/** The app's light colours (app_colors.dart). Fixed: the preview does not follow the portal's theme. */
const BLUE = '#2563EB';
const INK = '#111827';
const GREY = '#6B7280';
const LINE = '#E2E8F0';

const TILES: [LucideIcon, string, string, string][] = [[CalendarCheck, '2', 'Upcoming', BLUE], [CalendarDays, '0', 'Current', '#10B981'], [History, '1', 'Past', '#F59E0B'], [Heart, '0', 'Wishlist', '#EF4444']];
const TABS: [LucideIcon, string][] = [[Home, 'Home'], [CalendarDays, 'My Events'], [QrCode, 'Scan QR'], [Bell, 'Notification'], [Settings, 'Settings']];

const HEADER = (
    <div className="flex items-center gap-3">
        <span className="relative flex h-12 w-12 items-center justify-center rounded-full text-[15px]" style={{ backgroundColor: '#EFF3FB', color: BLUE }}>
            PK
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white" style={{ backgroundColor: '#10B981' }} />
        </span>
        <span className="flex-1 text-[16px] font-semibold leading-[22px]">Hi, Priya</span>
        <Bell className="mr-3 h-6 w-6" />
    </div>
);
const BELOW_THE_AD = (
    <>
        <div className="mt-4 grid shrink-0 grid-cols-4 gap-2">
            {TILES.map(([Icon, count, label, colour], i) => (
                <span key={label} className="flex flex-col items-center rounded-2xl border py-3" style={i ? { borderColor: LINE } : { borderColor: BLUE, backgroundColor: '#E9EFFD' }}>
                    <Icon className="h-[22px] w-[22px]" style={{ color: colour }} />
                    <span className="mt-1 text-[18px] font-semibold leading-[24px]" style={{ color: colour }}>{count}</span>
                    <span className="mt-0.5 text-[9px] leading-[12px]" style={{ color: i ? GREY : BLUE }}>{label}</span>
                </span>
            ))}
        </div>
        {[['Arjun & Meera', '20 Jan 2027, Wednesday'], ['Kavya & Rahul', '14 Feb 2027, Sunday']].map(([name, date]) => (
            <div key={name} className="mt-4 flex shrink-0 gap-3 rounded-2xl border p-3" style={{ borderColor: LINE }}>
                <span className="flex h-[88px] w-20 items-center justify-center rounded-2xl" style={{ backgroundColor: '#E9EFFD', color: BLUE }}><CalendarDays className="h-7 w-7" /></span>
                <span className="min-w-0 flex-1 text-[12px] leading-[20px]" style={{ color: GREY }}>
                    <span className="block text-[16px] font-semibold leading-[24px]" style={{ color: INK }}>{name}</span>
                    <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" style={{ color: BLUE }} />{date}</span>
                    <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" style={{ color: BLUE }} />06:00 PM Onwards</span>
                    <span className="flex items-center justify-end font-medium" style={{ color: BLUE }}>View Event<ChevronRight className="h-3.5 w-3.5" /></span>
                </span>
            </div>
        ))}
    </>
);
const TAB_BAR = (
    <div className="relative grid h-[60px] shrink-0 grid-cols-5 border-t bg-white" style={{ borderColor: LINE }}>
        {TABS.map(([Icon, label]) => {
            const scan = label === 'Scan QR';
            return (
                <span key={label} className="flex flex-col items-center justify-end gap-1 pb-2 text-[10px] leading-[14px]" style={{ color: scan || label === 'Home' ? BLUE : '#94A3B8' }}>
                    {scan ? <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full text-white" style={{ backgroundColor: BLUE }}><Icon className="h-5 w-5" /></span> : <Icon className="h-5 w-5" />}
                    <span className={scan ? '-mt-1' : undefined}>{label}</span>
                </span>
            );
        })}
    </div>
);

/** The other ad first, then this one arrives: the same movement as home_ads.dart, 400 ms. */
const WAIT = 600;
const MOVE = { duration: 400, delay: WAIT, easing: 'ease-in-out', fill: 'backwards' } as const;
const ARRIVE: Record<BannerTransition, [Keyframe[], KeyframeAnimationOptions]> = {
    slide: [[{ transform: 'translateX(100%)' }, { transform: 'none' }], MOVE],
    fade: [[{ opacity: 0 }, { opacity: 1 }], MOVE],
    zoom: [[{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], MOVE],
    none: [[{ opacity: 0 }, { opacity: 0 }], { duration: WAIT }],
};

/** Shows how the ad comes in each time `transition` changes or `plays` goes up. */
function Arrival({ transition, plays, children }: { transition: BannerTransition; plays: number; children: ReactNode }) {
    const before = useRef<HTMLDivElement>(null);
    const ad = useRef<HTMLDivElement>(null);
    const seen = useRef(`${transition}0`);
    useEffect(() => {
        const now = `${transition}${plays}`;
        // Not when the page opens, and not for people who asked for less motion.
        if (seen.current === now) return;
        seen.current = now;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const [frames, options] = ARRIVE[transition];
        const running = [ad.current?.animate(frames, options)];
        if (transition === 'slide') running.push(before.current?.animate([{ transform: 'none' }, { transform: 'translateX(-100%)' }], MOVE));
        return () => running.forEach((a) => a?.cancel());
    }, [transition, plays]);
    return (
        <div className="relative h-[172px] w-[344px] shrink-0 overflow-hidden rounded-2xl">
            <div ref={before} className="absolute inset-0 flex items-center justify-center text-[14px] font-medium" style={{ backgroundColor: '#CBD5E1', color: '#334155' }}>The ad before this one</div>
            <div ref={ad} className="absolute inset-0">{children}</div>
        </div>
    );
}

/**
 * The app's participant Home on a phone 376 px wide, with the ad at its place and size
 * (participant_home_screen.dart). Everything but the ad is a sample.
 */
export function PhonePreview({ banner }: { banner: BannerDesign }) {
    const [plays, setPlays] = useState(0);
    return (
        <div>
            <div className="mb-2 flex min-h-8 items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Preview</h2>
                <Button type="button" variant="outline" size="sm" className="h-8 motion-reduce:hidden" onClick={() => setPlays((n) => n + 1)}><Play className="mr-1.5 h-3.5 w-3.5" />Play transition</Button>
            </div>
            {/* --s is the scale; a short phone on small screens keeps the form near. */}
            <div className="mx-auto h-[calc(var(--h)*var(--s))] w-[calc(396px*var(--s))] [--h:470px] [--s:0.8] xl:[--h:790px] xl:[--s:0.7] xl:[@media(min-height:860px)]:[--s:0.86]" role="img" aria-label="The ad on the Home page of the app">
                <div aria-hidden className="flex h-[var(--h)] w-[396px] origin-top-left flex-col overflow-hidden rounded-[44px] border-[10px] border-[#111827] bg-white" style={{ transform: 'scale(var(--s))', color: INK }}>
                    <div className="flex h-9 shrink-0 items-center justify-between px-6 text-[12px] font-medium">
                        9:41
                        <span className="h-[18px] w-[72px] rounded-full bg-[#111827]" />
                        <span className="h-[11px] w-[22px] rounded-[3px] border-[1.5px] border-[#111827] p-px"><span className="block h-full w-3/4 rounded-[1px] bg-[#111827]" /></span>
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pt-3">
                        {HEADER}
                        <div className="mt-4 shrink-0"><Arrival transition={banner.transition} plays={plays}><BannerPreview banner={banner} /></Arrival></div>
                        <span className="mt-2 flex shrink-0 justify-center gap-2"><span className="h-2 w-[22px] rounded-full" style={{ backgroundColor: BLUE }} /><span className="h-2 w-2 rounded-full" style={{ backgroundColor: LINE }} /></span>
                        {BELOW_THE_AD}
                    </div>
                    {TAB_BAR}
                </div>
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">Names and events are samples.</p>
        </div>
    );
}
