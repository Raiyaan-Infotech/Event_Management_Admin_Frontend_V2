'use client';

import { useRef, useState } from 'react';
import { FileJson } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiMessage, type StudioColors } from '@/hooks/use-app-studio';
import { useSaveLibraryRow, type StudioPalette } from '@/hooks/use-app-studio-library';
import { FormDialog, LibraryPanel } from './shared';

const ROLES = [
    ['primary', 'Primary', 'Main buttons, highlights'],
    ['on_primary', 'On primary', 'Words on a primary button'],
    ['secondary', 'Secondary', 'Second accent'],
    ['background', 'Background', 'The screen'],
    ['surface', 'Surface', 'Cards'],
    ['text', 'Text', 'Main words'],
    ['muted', 'Muted text', 'Small, less important words'],
    ['border', 'Border', 'Lines'],
    ['success', 'Success', 'Done, accepted'],
    ['error', 'Error', 'Problems'],
] as const;

const LIGHT: StudioColors = {
    primary: '#7A1F3D', secondary: '#C89B3C', background: '#FFF9F5', surface: '#FFFFFF', text: '#2B2024',
    muted: '#6B5B60', border: '#E5D7D0', success: '#1E7A46', error: '#B3261E',
};
const DARK: StudioColors = {
    primary: '#F0A8C0', secondary: '#E3C27A', background: '#1A1216', surface: '#261B20', text: '#F7EDF0',
    muted: '#BFAFB5', border: '#43333A', success: '#7FD3A0', error: '#F2B8B5',
};
const HEX = /^#[0-9a-fA-F]{6}$/;
const DARK_WORDS = '#111111';
/** on_primary may stay empty: the server then uses white or near-black, whichever reads better. */
const fill = (c: StudioColors): StudioColors => (c.on_primary || !HEX.test(c.primary)
    ? c
    : { ...c, on_primary: contrast('#FFFFFF', c.primary) >= contrast(DARK_WORDS, c.primary) ? '#FFFFFF' : DARK_WORDS });
const isWrong = (role: string, value?: string) => !HEX.test(value ?? '') && !(role === 'on_primary' && !value);
const send = (c: StudioColors) => Object.fromEntries(Object.entries(c).filter(([, v]) => v));

const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** WCAG AA: words need 4.5 to 1, buttons and marks 3 to 1. */
const PAIRS = [
    ['on_primary', 'primary', 4.5], ['text', 'background', 4.5], ['text', 'surface', 4.5], ['muted', 'background', 4.5], ['muted', 'surface', 4.5],
    ['error', 'surface', 4.5], ['success', 'surface', 4.5], ['primary', 'background', 3],
] as const;
const labelOf = (role: string) => ROLES.find(([r]) => r === role)?.[1] ?? role;
const contrastProblems = (raw: StudioColors) => PAIRS.flatMap(([front, back, least]) => {
    const c = fill(raw);
    if (!HEX.test(c[front]) || !HEX.test(c[back])) return [];
    const ratio = contrast(c[front], c[back]);
    return ratio < least ? [`${labelOf(front)} on ${labelOf(back).toLowerCase()} is hard to read (${ratio.toFixed(1)} to 1, should be ${least} or more).`] : [];
});

function ColourSet({ title, colors, onChange }: { title: string; colors: StudioColors; onChange: (c: StudioColors) => void }) {
    const problems = contrastProblems(colors);
    const filled = fill(colors);
    return (
        <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">{title}</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ROLES.map(([role, label, hint]) => {
                    const id = `${title}-${role}`.replace(/\s/g, '-');
                    const set = (v: string) => onChange({ ...colors, [role]: v });
                    return (
                        <div key={role} className="space-y-1">
                            <Label htmlFor={id}>{label}</Label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="color"
                                    aria-label={`Pick ${label.toLowerCase()} colour`}
                                    className="h-9 w-10 shrink-0 cursor-pointer rounded border border-input bg-background p-1"
                                    value={HEX.test(filled[role] ?? '') ? filled[role] : '#ffffff'}
                                    onChange={(e) => set(e.target.value.toUpperCase())}
                                />
                                <Input id={id} className="font-mono" maxLength={7} placeholder={filled[role]} value={colors[role] ?? ''} onChange={(e) => set(e.target.value.trim())} aria-invalid={isWrong(role, colors[role])} />
                            </div>
                            <p className="text-xs text-muted-foreground">{role === 'on_primary' && !colors[role] ? `${hint}. Chosen for you.` : hint}</p>
                        </div>
                    );
                })}
            </div>
            {problems.length ? (
                <div role="status" className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                    <p className="font-medium">You can save this, but some words may be hard to read:</p>
                    <ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
                </div>
            ) : null}
        </fieldset>
    );
}

function PaletteForm({ palette, onClose }: { palette: StudioPalette | null; onClose: () => void }) {
    const save = useSaveLibraryRow('palettes');
    const [name, setName] = useState(palette?.name ?? '');
    const [light, setLight] = useState(palette?.light ?? LIGHT);
    const [dark, setDark] = useState(palette?.dark ?? DARK);
    const [hasDark, setHasDark] = useState(!!palette?.dark);
    const [error, setError] = useState<string | null>(null);

    const submit = () => {
        if (!name.trim()) return setError('Give the palette a name.');
        const wrong = [...ROLES.filter(([r]) => isWrong(r, light[r])), ...(hasDark ? ROLES.filter(([r]) => isWrong(r, dark[r])) : [])];
        if (wrong.length) return setError(`${wrong[0][1]}: write the colour as # and six letters or digits, e.g. #7A1F3D.`);
        setError(null);
        save.mutate(
            { id: palette?.id ?? null, body: { name: name.trim(), light: send(light), dark: hasDark ? send(dark) : null } },
            { onSuccess: onClose, onError: (e) => setError(apiMessage(e, 'Could not save the palette.')) },
        );
    };

    /** A palette file: { name, light, dark, label_on_primary? }. Only fills the form. */
    const fileInput = useRef<HTMLInputElement>(null);
    const readFile = async (file: File | undefined) => {
        if (!file) return;
        try {
            const json = JSON.parse(await file.text());
            const pick = (mode: 'light' | 'dark') => {
                const from = json[mode];
                const out = Object.fromEntries(ROLES.map(([r]) => [r, String(from[r] ?? (r === 'on_primary' ? json.label_on_primary?.[mode] ?? '' : '')).toUpperCase()]));
                const bad = ROLES.find(([r]) => isWrong(r, out[r]));
                if (bad) throw new Error(`${mode}: "${bad[0]}" is missing or not a colour`);
                return out;
            };
            const nextLight = pick('light');
            const nextDark = json.dark ? pick('dark') : null;
            setLight(nextLight);
            setHasDark(!!nextDark);
            if (nextDark) setDark(nextDark);
            if (json.name && !name.trim()) setName(String(json.name).slice(0, 60));
            setError(null);
        } catch (e) {
            setError(`This palette file cannot be used. ${e instanceof SyntaxError ? 'It is not valid JSON.' : e instanceof TypeError ? 'It has no "light" colours.' : (e as Error).message}`);
        }
    };

    return (
        <FormDialog
            wide
            title={palette ? 'Edit palette' : 'Add palette'}
            description={palette?.used_by.length ? 'Drafts using it change at once. A live theme changes only when it is published again.' : 'Components can use these colours by name, so one change here recolours the whole theme.'}
            error={error}
            saving={save.isPending}
            onClose={onClose}
            onSubmit={submit}
        >
            <div className="max-w-sm space-y-1.5">
                <Label htmlFor="palette-name">Palette name</Label>
                <Input id="palette-name" maxLength={60} placeholder="e.g. Royal Maroon" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
                <input ref={fileInput} type="file" accept=".json" aria-label="Palette file" className="hidden" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ''; }} />
                <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}><FileJson className="mr-1.5 h-4 w-4" /> Fill from a JSON file</Button>
            </div>
            <ColourSet title="Light colours" colors={light} onChange={setLight} />
            <label className="flex items-center gap-2.5 text-sm">
                <Checkbox checked={hasDark} onCheckedChange={(v) => setHasDark(v === true)} />
                <span>Add dark colours, for phones in dark mode</span>
            </label>
            {hasDark ? <ColourSet title="Dark colours" colors={dark} onChange={setDark} /> : null}
        </FormDialog>
    );
}

const Strip = ({ colors, label }: { colors: StudioColors; label: string }) => (
    <div role="img" aria-label={label} className="flex h-7 w-full max-w-md overflow-hidden rounded-md border border-border">
        {ROLES.map(([role, name]) => <span key={role} className="flex-1" title={`${name} ${fill(colors)[role]}`} style={{ background: fill(colors)[role] }} />)}
    </div>
);

export default function ColoursPanel() {
    return (
        <LibraryPanel
            kind="palettes"
            title="Colours"
            description="Colour palettes for App Studio themes: ten named colours, light and dark."
            noun="palette"
            emptyText="Add a palette to give a theme one set of colours that you can change in one place."
            nameOf={(p) => p.name}
            renderRow={(p) => (
                <div className="space-y-2">
                    <p className="font-semibold">{p.name} <span className="text-xs font-normal text-muted-foreground">· version {p.version}</span></p>
                    <Strip colors={p.light} label="Light colours" />
                    {p.dark ? <Strip colors={p.dark} label="Dark colours" /> : null}
                </div>
            )}
            renderForm={(palette, close) => <PaletteForm palette={palette} onClose={close} />}
        />
    );
}
