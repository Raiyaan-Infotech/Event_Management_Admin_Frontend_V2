'use client';

/** The App Studio tab of a theme that has no design yet (2026-12-23): it gets one from its theme JSON, like a new theme. */

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ThemeJsonField, useThemeJson, type ThemeJson } from './theme-json';

export function AddDesign({ note, onDirty, onSave }: {
    note?: string;
    onDirty?: (dirty: boolean) => void;
    /** Resolves when saved (the design then opens); rejects with a message to show. */
    onSave: (json: ThemeJson) => Promise<void>;
}) {
    const json = useThemeJson();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const dirty = !json.empty;
    useEffect(() => {
        onDirty?.(dirty);
        return () => onDirty?.(false);
    }, [dirty, onDirty]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving || !json.ready) return;
        setSaving(true);
        setError('');
        try {
            await onSave(json);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'The design could not be saved. Try again.');
        }
        setSaving(false);
    };

    return (
        <Card className="mx-auto max-w-2xl p-5">
            <form onSubmit={submit} noValidate className="space-y-4">
                <p className="font-semibold">This theme has no App Studio design yet</p>
                <p className="text-sm text-muted-foreground">Upload its theme JSON. The design then opens here to edit. {note}</p>
                <ThemeJsonField json={json} disabled={saving} required />
                {error ? <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
                <div className="flex justify-end border-t border-border pt-4">
                    <Button type="submit" disabled={saving || !json.ready}>
                        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        {saving ? 'Saving…' : 'Save design'}
                    </Button>
                </div>
            </form>
        </Card>
    );
}
