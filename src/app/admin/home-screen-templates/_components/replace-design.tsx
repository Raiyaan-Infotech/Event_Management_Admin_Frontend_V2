'use client';

/** Theme JSON in the Content tab: a new file replaces the theme's App Studio design, after a check and a popup. */

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ConfirmResetDialog } from '@/components/common/confirm-reset-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from '@/lib/toast';
import { apiMessage, useReplaceDesign, type AppStudioDesign } from '@/hooks/use-app-studio';
import { ThemeJsonField, designSize, useThemeJson } from './theme-json';

export function ReplaceDesign({ design, draft, name, studioDirty, onDirty, onReplaced }: {
    design: AppStudioDesign;
    draft: Record<string, unknown>;
    name: string;
    /** App Studio has changes that are not saved: replacing the design loses them. */
    studioDirty: boolean;
    onDirty: (dirty: boolean) => void;
    onReplaced: () => void;
}) {
    const json = useThemeJson(draft.theme as Record<string, unknown>);
    const replaceDesign = useReplaceDesign();
    const [asking, setAsking] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const dirty = !json.empty;
    useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);

    const replace = async () => {
        if (saving || !json.check?.design) return;
        setSaving(true);
        setError('');
        try {
            await replaceDesign(design.id, json.check.design);
            json.setText('');
            toast.success('The design is replaced. See it in App Studio.');
            onReplaced();
        } catch (e) {
            setError(apiMessage(e, 'The design could not be replaced. Try again.'));
        }
        setSaving(false);
    };

    return (
        <Card className="space-y-3 p-4">
            <ThemeJsonField json={json} disabled={saving}>
                <p className="px-1 text-sm">
                    <span className="font-semibold">Design now:</span> {designSize(draft)}
                    <span className="block text-xs text-muted-foreground">
                        {design.version ? `Version ${design.version} published${design.has_unpublished_changes ? ', with newer draft changes' : ''}` : 'Draft, not published yet'}. To use another one, upload its JSON.
                    </span>
                </p>
            </ThemeJsonField>
            {json.ready ? (
                <Button type="button" className="w-full" disabled={saving} onClick={() => setAsking(true)}>
                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {saving ? 'Replacing…' : 'Replace the design'}
                </Button>
            ) : null}
            {error ? <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
            <ConfirmResetDialog
                open={asking}
                onOpenChange={setAsking}
                onConfirm={() => void replace()}
                title="Replace the design?"
                description={`The design of "${name}" now (${designSize(draft)}) is removed${studioDirty ? ', with your unsaved App Studio changes,' : ''} and cannot be brought back. The new one (${designSize(json.check?.design)}) is saved as a draft: press Update in App Studio to publish it.`}
                confirmText="Replace the design"
            />
        </Card>
    );
}
