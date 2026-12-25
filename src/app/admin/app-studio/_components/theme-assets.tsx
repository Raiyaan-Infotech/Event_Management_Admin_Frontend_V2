'use client';

/**
 * Theme assets (2026-12-24): the heading font, body font, icon library and colour palette one
 * theme uses, by name and with a small preview. Components are not here: they belong to the
 * project library, shared by all themes.
 */

import { Palette } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { fontFaceCss, fontFamilyOf, iconFamilyOf, useIconGlyphs } from '@/hooks/use-app-studio-library';
import type { StudioCatalog, StudioColors } from '@/hooks/use-app-studio';
import { PaletteStrip } from './palette-strip';

interface Font { name: string; file: { id: number; version: number; weights: string[] } | null }
interface Colours { name: string; light: StudioColors; dark: StudioColors | null }
export interface ThemeLook {
    heading: Font;
    body: Font;
    icons: { name: string; set: { id: number; version: number } | null };
    palette: Colours | null;
    primary?: string;
    /** Days of a Multi Day theme with colours of their own. */
    days: (Colours & { days: number[] })[];
}

type Ids = Partial<Record<'headingFontId' | 'bodyFontId' | 'iconSetId' | 'paletteId', number | null>>;
type Draft = { theme?: Ids & { fontFamily?: string; headingFontFamily?: string; primaryColor?: string }; screens?: { day?: number; paletteId?: number | null }[] };
type PublishedFont = { id: number | null; family: string; version?: number; files?: Record<string, unknown> };
type Published = {
    theme?: {
        primaryColor?: string;
        fonts?: { heading: PublishedFont; body: PublishedFont };
        icons?: { source: string; id?: number; name: string; version?: number };
        palette?: Colours | null;
    };
    screens?: { day?: number; palette?: Colours }[];
};

const BUILT_IN = 'Built-in icons';

/** Days that share a palette stand together. */
const byPalette = (list: { day?: number; palette?: Colours | null }[]) => {
    const groups = new Map<string, Colours & { days: number[] }>();
    for (const { day, palette } of list) {
        if (!day || !palette) continue;
        const group = groups.get(palette.name);
        if (group) group.days.push(day);
        else groups.set(palette.name, { ...palette, days: [day] });
    }
    return [...groups.values()];
};

/** Of a draft or a checked JSON, which hold ids. */
export function draftLook(design: Record<string, unknown>, catalog: StudioCatalog): ThemeLook {
    const { theme = {}, screens = [] } = design as Draft;
    const font = (id: number | null | undefined, name = 'Inter'): Font => {
        const file = catalog.fonts.find((f) => f.id === id);
        return { name: file?.name ?? name, file: file ?? null };
    };
    const palettes = new Map(catalog.palettes.map((p) => [p.id, p]));
    const set = catalog.iconSets.find((i) => i.id === theme.iconSetId);
    return {
        heading: font(theme.headingFontId, theme.headingFontFamily),
        body: font(theme.bodyFontId, theme.fontFamily),
        icons: { name: set?.name ?? BUILT_IN, set: set ?? null },
        palette: palettes.get(theme.paletteId ?? 0) ?? null,
        primary: theme.primaryColor,
        days: byPalette(screens.map((s) => ({ day: s.day, palette: palettes.get(s.paletteId ?? 0) }))),
    };
}

/** Of a published design, which holds its own copy of the values: what guests see. */
export function publishedLook(design: Record<string, unknown>): ThemeLook | null {
    const { theme, screens = [] } = design as Published;
    if (!theme?.fonts || !theme.icons) return null;
    const font = (f: PublishedFont): Font => ({
        name: f.family,
        file: f.id ? { id: f.id, version: f.version ?? 1, weights: Object.keys(f.files ?? {}) } : null,
    });
    const { id, version, name, source } = theme.icons;
    return {
        heading: font(theme.fonts.heading),
        body: font(theme.fonts.body),
        icons: source === 'custom' && id ? { name, set: { id, version: version ?? 1 } } : { name: BUILT_IN, set: null },
        palette: theme.palette ?? null,
        primary: theme.primaryColor,
        days: byPalette(screens),
    };
}

const familyOf = ({ name, file }: Font) => (file ? `"${fontFamilyOf(file)}"` : `"${name}", sans-serif`);

const Row = ({ label, name, children }: { label: string; name: string; children?: React.ReactNode }) => (
    <div className="min-w-0 space-y-1.5 py-3">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="min-w-0 space-y-1.5">
            <p className="break-words text-sm font-semibold">{name}</p>
            {children}
        </dd>
    </div>
);

const Strips = ({ palette }: { palette: Colours }) => (
    <div className="space-y-1">
        <PaletteStrip colors={palette.light} label={`${palette.name}, light`} />
        {palette.dark ? <PaletteStrip colors={palette.dark} label={`${palette.name}, dark`} /> : null}
    </div>
);

const dayNames = (days: number[]) => `${days.length > 1 ? 'Days' : 'Day'} ${days.join(', ')}`;

export function ThemeAssets({ look, note, action }: { look: ThemeLook; note?: React.ReactNode; action?: React.ReactNode }) {
    const { heading, body, icons, palette, days, primary } = look;
    const { data: glyphs } = useIconGlyphs(icons.set);
    const files = [heading.file, body.file].filter((f) => f !== null);
    return (
        <Card className="min-w-0 p-4">
            <style>{fontFaceCss([...new Map(files.map((f) => [f.id, f])).values()], icons.set)}</style>
            <h2 className="flex items-center gap-2.5 rounded-lg bg-primary/5 px-3 py-2 text-base font-bold">
                <Palette className="h-5 w-5 text-primary" aria-hidden /> Theme assets
            </h2>
            {note ? <p className="mt-3 text-sm text-muted-foreground">{note}</p> : null}
            <dl className="mt-1 divide-y divide-border">
                <Row label="Heading font" name={heading.name}>
                    <p aria-hidden className="truncate text-2xl leading-snug" style={{ fontFamily: familyOf(heading), fontWeight: 700 }}>Arjun &amp; Meera</p>
                </Row>
                <Row label="Body font" name={body.name}>
                    <p aria-hidden className="truncate text-base" style={{ fontFamily: familyOf(body) }}>Friday, 25 December 2026</p>
                </Row>
                <Row label="Icons" name={icons.name}>
                    {icons.set ? (
                        <div aria-hidden className="flex h-6 flex-wrap gap-3 overflow-hidden text-xl leading-6" style={{ fontFamily: `"${iconFamilyOf(icons.set)}"` }}>
                            {Object.entries(glyphs ?? {}).slice(0, 10).map(([name, code]) => <span key={name}>{String.fromCodePoint(code)}</span>)}
                        </div>
                    ) : null}
                </Row>
                <Row label="Colours" name={palette?.name ?? (primary ? `No palette, main colour ${primary}` : 'No palette')}>
                    {palette ? <Strips palette={palette} /> : primary ? <div className="h-5 w-20 rounded border border-border" style={{ background: primary }} /> : null}
                </Row>
                {days.map((d) => (
                    <Row key={d.name} label={`Colours of ${dayNames(d.days)}`} name={d.name}><Strips palette={d} /></Row>
                ))}
            </dl>
            {action ? <div className="mt-2">{action}</div> : null}
        </Card>
    );
}
