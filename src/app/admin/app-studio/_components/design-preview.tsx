'use client';

/** A saved App Studio design drawn as a phone, to look at only (Preview Theme). */

import { Loader2 } from 'lucide-react';
import { apiMessage, useAppStudioCatalog, useAppStudioDesign } from '@/hooks/use-app-studio';
import { iconSetApi } from '@/hooks/use-app-studio-library';
import AppStudioJsx from './AppStudio';
import './studio.scoped.css';

const AppStudio = AppStudioJsx as unknown as React.ComponentType<Record<string, unknown>>;

const Message = ({ children }: { children: React.ReactNode }) => (
    <div className="flex h-[560px] w-[300px] items-center justify-center rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        <div>{children}</div>
    </div>
);

export default function DesignPreview({ designId }: { designId: number | null }) {
    const { data: design, error: designError } = useAppStudioDesign(designId);
    const { data: catalog, error: catalogError } = useAppStudioCatalog();
    const error = designError ?? (catalog ? null : catalogError);

    if (!designId) return <Message>This theme has no design yet. Add it in Edit Theme, App Studio tab.</Message>;
    if (error) return <Message>{apiMessage(error, 'The design could not be loaded. Try again.')}</Message>;
    if (!design || !catalog) return <Message><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading the design…</Message>;
    if (!design.draft) return <Message>This theme has no design yet. Add it in Edit Theme, App Studio tab.</Message>;
    return (
        <div className="ei-app-studio !h-auto !bg-transparent">
            <AppStudio
                // Drawn again when the saved design changes.
                key={`${design.id}-${design.draft_revision}`}
                viewOnly
                initialSchema={design.draft}
                meta={{ id: design.id, name: design.name, version: design.version }}
                catalog={catalog}
                onLoadGlyphs={iconSetApi.glyphs}
            />
        </div>
    );
}
