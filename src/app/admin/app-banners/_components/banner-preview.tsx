'use client';

import { useLayoutEffect, useRef } from 'react';
import { ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BannerButton, BannerDesign } from '@/hooks/use-app-banners';

/** The ad is drawn at this size, as on a phone 376 px wide, and scaled to `width`. */
const W = 344;
const H = W / 2;

const JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end', 'space-between': 'space-between', stack: 'flex-start' } as const;

/** Black or white, whichever reads better on `hex`. */
const inkOn = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#111827' : '#FFFFFF';
};

function PreviewButton({ button, color, stacked }: { button: BannerButton | null; color: string; stacked: boolean }) {
    if (!button?.enabled) return null;
    return (
        <span
            className={cn('inline-flex min-w-0 items-center justify-center rounded-lg border-[1.5px] px-3.5 text-[12px] font-semibold', stacked ? 'h-7' : 'h-8')}
            style={button.style === 'Primary'
                ? { backgroundColor: color, borderColor: color, color: inkOn(color) }
                : { color, borderColor: button.style === 'Outline' ? color : 'transparent' }}
        >
            <span className="truncate">{button.label || 'Button'}</span>
        </span>
    );
}

/**
 * One ad as the app draws it. The app's twin is lib/features/participant/home/home_ads.dart:
 * change both together.
 */
export function BannerPreview({ banner, width = W, className }: { banner: BannerDesign; width?: number; className?: string }) {
    const words = banner.type === 'text';
    // As the app's FittedBox: words that are too high for the banner are drawn smaller, never cut.
    const text = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = text.current;
        if (el) el.style.transform = `scale(${Math.min(1, (H - 24) / el.offsetHeight)})`;
    });
    const stacked = banner.button_layout === 'stack';
    const align = banner.content_alignment;
    const hasButtons = !!(banner.button_1_json?.enabled || banner.button_2_json?.enabled);
    return (
        <div className={cn('shrink-0 overflow-hidden', className)} style={{ width, height: width / 2, borderRadius: 16 * (width / W) }}>
            <div className="relative origin-top-left overflow-hidden" style={{ width: W, height: H, transform: `scale(${width / W})`, backgroundColor: words ? '#2563EB' : undefined }}>
                {banner.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={banner.image_url} alt={words ? '' : 'Ad image'} className={cn('absolute inset-0 h-full w-full', words ? 'object-cover' : 'bg-muted object-contain')} />
                ) : words ? null : (
                    <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted text-sm text-muted-foreground">
                        <ImageIcon className="h-8 w-8" aria-hidden />
                        No image yet
                    </span>
                )}
                {words && banner.image_url && banner.overlay_enabled ? (
                    <span className="absolute inset-0" style={{ backgroundColor: banner.overlay_color, opacity: banner.overlay_opacity / 100 }} />
                ) : null}
                {words ? (
                    <div className="absolute inset-0 flex items-center px-4 py-3">
                    <div ref={text} className="w-full shrink-0" style={{ textAlign: align, transformOrigin: `${align} center` }}>
                        <p className="line-clamp-2 break-words text-[18px] font-semibold leading-[24px]" style={{ color: banner.title_color }}>{banner.title || 'Your title'}</p>
                        {banner.description ? (
                            <p className="mt-1 line-clamp-3 whitespace-pre-line break-words text-[12px] leading-[16px]" style={{ color: banner.description_color }}>{banner.description}</p>
                        ) : null}
                        {hasButtons ? (
                            <div
                                className={cn('mt-3 flex min-w-0 gap-2', stacked && 'flex-col gap-1.5')}
                                style={stacked
                                    ? { alignItems: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start' }
                                    : { justifyContent: JUSTIFY[banner.button_layout] }}
                            >
                                <PreviewButton button={banner.button_1_json} color={banner.title_color} stacked={stacked} />
                                <PreviewButton button={banner.button_2_json} color={banner.title_color} stacked={stacked} />
                            </div>
                        ) : null}
                    </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
