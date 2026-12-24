'use client';

/**
 * Shared pieces of Mobile App → Home Screen Themes (2026-12-11 designs): the phone
 * frame around a theme screenshot, status / default pills, the ⋮ action menu (8
 * actions) and the delete popup (our usual centre popup, not the design's page).
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    Eye, Pencil, Smartphone, ImageUp, Star, CalendarDays, Power, Trash2, MoreVertical, Layers,
} from 'lucide-react';
import { DeleteDialog } from '@/components/common/delete-dialog';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useDeleteHomeScreenTemplate, type HomeScreenTemplate } from '@/hooks/use-home-screen-templates';

export const THEMES_BASE = '/admin/home-screen-templates';

export const themeRoutes = {
    list: THEMES_BASE,
    grid: `${THEMES_BASE}?view=grid`,
    create: `${THEMES_BASE}/create`,
    view: (id: number) => `${THEMES_BASE}/${id}`,
    edit: (id: number, from: EditOrigin = 'themes', tab: EditTab = 'content') => `${THEMES_BASE}/${id}/edit?tab=${tab}&from=${from}`,
    preview: (id: number) => `${THEMES_BASE}/${id}/preview`,
    replace: (id: number) => `${THEMES_BASE}/${id}/replace-screenshot`,
    setDefault: (id: number) => `${THEMES_BASE}/${id}/set-default`,
    events: (id: number) => `${THEMES_BASE}/${id}/events`,
    status: (id: number) => `${THEMES_BASE}/${id}/status`,
};

/** Where Edit Theme was opened from: its Back button returns there. */
export type EditOrigin = 'themes' | 'grid' | 'details' | 'studio';
export type EditTab = 'content' | 'studio';

export const isActiveTheme = (t: Pick<HomeScreenTemplate, 'is_active'>) => Number(t.is_active) === 1;
export const isMultiTheme = (t: Pick<HomeScreenTemplate, 'screen_type'>) => t.screen_type === 'multi';

/** Edit Theme opens App Studio first. The older Multi Day themes are coded in the app: Content. */
export const editThemeHref = (t: HomeScreenTemplate, from?: EditOrigin) => themeRoutes.edit(t.id, from, isMultiTheme(t) && !isStudioTheme(t) ? 'content' : 'studio');

/**
 * Made in App Studio with the short Create Theme form: its design is its only look. The other
 * Single Day themes keep the look coded in the app, whatever is drafted for them in App Studio.
 */
export const isStudioTheme = (t: Pick<HomeScreenTemplate, 'app_studio_only'>) => Number(t.app_studio_only) === 1;

/** Made in App Studio and not published yet: it cannot be shown to organizers or be a default (the server refuses it too). */
export const needsPublish = (t: Pick<HomeScreenTemplate, 'app_studio_only' | 'design_published'>) => isStudioTheme(t) && !t.design_published;
export const NEEDS_PUBLISH_NOTE = 'The design of this theme is not published yet. Publish it in the App Studio tab first; then it can be shown to organizers and set as default.';

/** A theme without a category is for every event category. */
export const themeCategory = (t: Pick<HomeScreenTemplate, 'event_category_id' | 'eventCategory'>) => t.eventCategory?.name ?? (t.event_category_id ? '—' : 'All categories');

export const isDefaultTheme = (t: Pick<HomeScreenTemplate, 'is_default'>) => Number(t.is_default) === 1;

export const formatDateTime = (value?: string | null) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
};

export const formatDate = (value?: string | null) => {
    if (!value) return '';
    const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatSize = (bytes?: number | null) =>
    !bytes ? '—' : bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;

/** The theme screenshot in a phone frame. `size` = frame width in px. */
export function ThemePhone({ src, size = 240, className }: { src?: string | null; size?: number; className?: string }) {
    const radius = Math.round(size * 0.14);
    const pad = Math.max(3, Math.round(size * 0.035));
    return (
        <div
            className={cn('relative h-fit shrink-0 self-start bg-neutral-900 shadow-lg', className)}
            style={{ width: size, padding: pad, borderRadius: radius }}
        >
            <div className="relative aspect-[9/19] w-full overflow-hidden bg-muted" style={{ borderRadius: radius - pad }}>
                {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" className="h-full w-full object-cover object-top" />
                ) : (
                    <span className="flex h-full w-full flex-col items-center justify-center gap-2 px-2 text-center text-xs text-muted-foreground">
                        <Smartphone className={size >= 100 ? 'h-7 w-7' : 'h-5 w-5'} aria-hidden />
                        {size >= 100 ? 'No picture yet' : null}
                    </span>
                )}
                {size >= 120 ? (
                    <span
                        className="absolute left-1/2 top-[1.5%] -translate-x-1/2 rounded-full bg-neutral-900"
                        style={{ width: size * 0.3, height: Math.max(6, size * 0.06) }}
                    />
                ) : null}
            </div>
        </div>
    );
}

export function StatusPill({ active, pending }: { active: boolean; pending?: boolean }) {
    if (pending) {
        return <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-600">● Pending</span>;
    }
    return active ? (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Active
        </span>
    ) : (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-orange-500/10 px-2.5 py-0.5 text-xs font-semibold text-orange-600">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
            Inactive
        </span>
    );
}

export function DefaultPill() {
    return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-600">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            Default
        </span>
    );
}

/** Single Day / Multi Day (with its number of day designs). */
export function ThemeTypePill({ theme, className }: { theme: Pick<HomeScreenTemplate, 'screen_type' | 'day_images'>; className?: string }) {
    const multi = isMultiTheme(theme);
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
                multi ? 'bg-violet-500/10 text-violet-600' : 'bg-sky-500/10 text-sky-600',
                className,
            )}
        >
            {multi ? <Layers className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
            {multi ? `Multi Day · ${theme.day_images?.length ?? 0} days` : 'Single Day'}
        </span>
    );
}

/** The Multi Day screenshots in a row of small phones, Day 1..N. */
export function DayScreens({ days, size = 84, active, onPick }: {
    days: { day: number; image_url: string }[];
    size?: number;
    active?: number;
    onPick?: (day: number) => void;
}) {
    return (
        <div className="flex flex-wrap gap-3">
            {days.map((d) => (
                <button
                    key={d.day}
                    type="button"
                    onClick={() => onPick?.(d.day)}
                    disabled={!onPick}
                    className={cn('flex flex-col items-center gap-1.5 rounded-lg p-1 disabled:cursor-default', active === d.day && 'bg-primary/10 ring-2 ring-primary')}
                >
                    <ThemePhone src={d.image_url} size={size} />
                    <span className={cn('text-xs font-semibold', active === d.day ? 'text-primary' : 'text-muted-foreground')}>Day {d.day}</span>
                </button>
            ))}
        </div>
    );
}

export function ThemeCodeChip({ code, className }: { code?: string | null; className?: string }) {
    return (
        <span className={cn('inline-flex whitespace-nowrap rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary', className)}>
            {code || '—'}
        </span>
    );
}

/** One "label : value" row used by the detail / action pages. */
export function InfoRow({ icon: Icon, label, children }: { icon?: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
    return (
        <div className="flex min-w-0 items-center gap-3 border-b border-border py-2.5 last:border-b-0">
            {Icon ? <Icon className="h-4 w-4 shrink-0 text-muted-foreground" /> : null}
            <span className="w-36 shrink-0 text-sm text-muted-foreground">{label}</span>
            <span className="min-w-0 break-words text-sm font-medium text-foreground">{children}</span>
        </div>
    );
}

/**
 * The delete popup. A theme events still use cannot be deleted: the same popup says
 * so and keeps Delete off (the server refuses it too).
 */
export function ThemeDeletePopup({
    theme,
    onClose,
    onDeleted,
}: {
    theme: HomeScreenTemplate | null;
    onClose: () => void;
    onDeleted?: () => void;
}) {
    const remove = useDeleteHomeScreenTemplate(onDeleted);
    const used = theme?.assigned_events ?? 0;
    // The category's default theme cannot be deleted either (the server refuses it too).
    const isDefault = !!theme && isDefaultTheme(theme);
    const blocked = used > 0 || isDefault;
    return (
        <DeleteDialog
            open={!!theme}
            onOpenChange={(open) => !open && onClose()}
            title={blocked ? 'Cannot delete theme' : 'Delete theme'}
            description={
                !theme
                    ? ''
                    : isDefault
                        ? `"${theme.name}" is the default theme for ${themeCategory(theme)}. Set another theme as default first, then delete this one.`
                    : used > 0
                        ? `"${theme.name}" is used by ${used} event${used === 1 ? '' : 's'}. Move ${used === 1 ? 'it' : 'them'} to another theme first, or deactivate this theme instead.`
                        : `Delete "${theme.name}" (${theme.theme_code ?? ''})? This cannot be undone.`
            }
            confirmDisabled={blocked}
            isDeleting={remove.isPending}
            onConfirm={() => {
                if (theme && !blocked) remove.mutate(theme.id, { onSuccess: onClose });
            }}
        />
    );
}

/** The ⋮ menu — the 8 actions of the design. Delete opens the popup via `onDelete`. */
export function ThemeActionsMenu({
    theme,
    onDelete,
    from = 'themes',
    className,
}: {
    theme: HomeScreenTemplate;
    onDelete: (t: HomeScreenTemplate) => void;
    from?: EditOrigin;
    className?: string;
}) {
    const router = useRouter();
    const active = isActiveTheme(theme);
    const items: { icon: React.ComponentType<{ className?: string }>; label: string; href?: string; danger?: boolean; onClick?: () => void }[] = [
        { icon: Eye, label: 'View Details', href: themeRoutes.view(theme.id) },
        { icon: Pencil, label: 'Edit Theme', href: editThemeHref(theme, from) },
        { icon: Smartphone, label: 'Preview Theme', href: themeRoutes.preview(theme.id) },
        // Made in App Studio: another JSON, in Content. Multi Day: a screenshot per day, there too.
        { icon: ImageUp, label: 'Replace Theme', href: isStudioTheme(theme) || isMultiTheme(theme) ? themeRoutes.edit(theme.id, from) : themeRoutes.replace(theme.id) },
        { icon: Star, label: 'Set as Default', href: themeRoutes.setDefault(theme.id) },
        { icon: CalendarDays, label: 'View Assigned Events', href: themeRoutes.events(theme.id) },
        { icon: Power, label: active ? 'Deactivate' : 'Activate', href: themeRoutes.status(theme.id) },
        { icon: Trash2, label: 'Delete', danger: true, onClick: () => onDelete(theme) },
    ];
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                className={cn('flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:bg-muted', className)}
                aria-label={`Actions for ${theme.name}`}
            >
                <MoreVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                {items.map((it) => (
                    <DropdownMenuItem
                        key={it.label}
                        onClick={() => (it.onClick ? it.onClick() : it.href && router.push(it.href))}
                        className={cn('gap-2.5', it.danger && 'text-destructive')}
                    >
                        <it.icon className="h-4 w-4" />
                        {it.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** The image's real size, read in the browser (the Theme Screenshot "Resolution" line). */
export function useImageSize(src?: string | null) {
    const [size, setSize] = useState<{ src: string; w: number; h: number } | null>(null);
    useEffect(() => {
        if (!src) return;
        let alive = true;
        const img = new Image();
        img.onload = () => { if (alive) setSize({ src, w: img.naturalWidth, h: img.naturalHeight }); };
        img.src = src;
        return () => { alive = false; };
    }, [src]);
    return size && size.src === src ? { w: size.w, h: size.h } : null;
}
