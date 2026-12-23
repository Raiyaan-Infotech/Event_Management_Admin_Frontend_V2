import type { StudioCheck } from '@/hooks/use-app-studio';

const LOOK = ['headingFontId', 'bodyFontId', 'iconSetId', 'paletteId'] as const;
type Theme = Record<string, unknown>;

/**
 * Checks a design that is to replace the one a theme has. Fonts, icons and colours the JSON does
 * not name stay the theme's own; a theme without them gets the project library's. One given as
 * null never brings in the library's.
 */
export async function checkImport(text: string, own: Theme, library: Theme | null, validate: (schema: unknown) => Promise<StudioCheck>): Promise<StudioCheck> {
    const fence = /^[^{]*```[a-z]*\s*([\s\S]*?)```/i.exec(text);
    let json: { screens?: unknown; theme?: Theme } | null = null;
    try { json = JSON.parse((fence ? fence[1] : text).replace(/^\uFEFF/, '')); } catch { /* the server says what is wrong */ }
    // Not a design at all: the server says why, in the same words as Create Theme.
    if (!json || !Array.isArray(json.screens)) {
        const answer = await validate(text);
        return answer.valid ? { valid: false, errors: ['Paste only the JSON, without other words around it.'], warnings: [], design: null } : answer;
    }
    const named = json.theme && typeof json.theme === 'object' ? json.theme : {};
    const base = Object.fromEntries(LOOK.map((k) => [k, own[k] || (k in named ? null : library?.[k]) || null]));
    const given = Object.fromEntries(Object.entries(named).filter(([, v]) => v !== null && v !== ''));
    return validate({ ...json, theme: { ...own, ...base, ...given } });
}
