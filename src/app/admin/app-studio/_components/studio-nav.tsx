import Link from 'next/link';
import { cn } from '@/lib/utils';

const LIBRARY = '/admin/app-studio/library';
const ASSETS = [
    { id: 'fonts', label: 'Fonts', href: `${LIBRARY}?tab=fonts` },
    { id: 'icons', label: 'Icons', href: `${LIBRARY}?tab=icons` },
    { id: 'colours', label: 'Colours', href: `${LIBRARY}?tab=colours` },
] as const;

export type StudioSection = 'themes' | 'project' | (typeof ASSETS)[number]['id'];

const LINKS = [
    { label: 'Themes', href: '/admin/app-studio', holds: ['themes'] },
    { label: 'Project library', href: LIBRARY, holds: ['project'] },
    { label: 'Theme assets', href: ASSETS[0].href, holds: ASSETS.map((a) => a.id) },
] satisfies { label: string; href: string; holds: StudioSection[] }[];

/** Themes, the project library (shared by all of them), and the assets each theme picks from. */
export function StudioNav({ current }: { current: StudioSection }) {
    const inAssets = ASSETS.some((a) => a.id === current);
    return (
        <div className="mb-4">
            <nav aria-label="App Studio" className="flex gap-1 overflow-x-auto border-b border-border">
                {LINKS.map((l) => {
                    const on = (l.holds as StudioSection[]).includes(current);
                    return (
                        <Link
                            key={l.label}
                            href={l.href}
                            aria-current={on ? (inAssets ? 'true' : 'page') : undefined}
                            className={cn(
                                '-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors sm:px-4',
                                on ? 'border-primary font-semibold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {l.label}
                        </Link>
                    );
                })}
            </nav>
            {inAssets ? (
                <nav aria-label="Theme assets" className="mt-3 flex gap-2">
                    {ASSETS.map((a) => (
                        <Link
                            key={a.id}
                            href={a.href}
                            aria-current={a.id === current ? 'page' : undefined}
                            className={cn(
                                'inline-flex min-h-11 items-center rounded-md border px-4 text-sm transition-colors',
                                a.id === current ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {a.label}
                        </Link>
                    ))}
                </nav>
            ) : null}
        </div>
    );
}
