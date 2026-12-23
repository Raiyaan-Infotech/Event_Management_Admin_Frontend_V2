import Link from 'next/link';
import { cn } from '@/lib/utils';

const LINKS = [
    { id: 'themes', label: 'Themes', href: '/admin/app-studio' },
    { id: 'project', label: 'Project library', href: '/admin/app-studio/library' },
    { id: 'fonts', label: 'Fonts', href: '/admin/app-studio/library?tab=fonts' },
    { id: 'icons', label: 'Icons', href: '/admin/app-studio/library?tab=icons' },
    { id: 'colours', label: 'Colours', href: '/admin/app-studio/library?tab=colours' },
    { id: 'components', label: 'Components', href: '/admin/app-studio/library?tab=components' },
] as const;

export type StudioSection = (typeof LINKS)[number]['id'];

/** Themes + the library they are built from. */
export function StudioNav({ current }: { current: StudioSection }) {
    return (
        <nav aria-label="App Studio" className="mb-4 flex gap-1 overflow-x-auto border-b border-border">
            {LINKS.map((l) => (
                <Link
                    key={l.id}
                    href={l.href}
                    aria-current={l.id === current ? 'page' : undefined}
                    className={cn(
                        '-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm transition-colors',
                        l.id === current
                            ? 'border-primary font-semibold text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground',
                    )}
                >
                    {l.label}
                </Link>
            ))}
        </nav>
    );
}
