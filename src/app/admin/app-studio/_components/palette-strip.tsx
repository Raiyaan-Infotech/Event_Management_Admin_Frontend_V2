import type { StudioColors } from '@/hooks/use-app-studio';

const ROLES = ['primary', 'on_primary', 'secondary', 'background', 'surface', 'text', 'muted', 'border', 'success', 'error'];

/** The colours of a palette side by side. */
export const PaletteStrip = ({ colors, label }: { colors: StudioColors; label: string }) => (
    <div role="img" aria-label={label} className="flex h-5 overflow-hidden rounded border border-border">
        {ROLES.filter((r) => colors[r]).map((r) => <span key={r} className="flex-1" style={{ background: colors[r] }} />)}
    </div>
);
