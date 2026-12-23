'use client';

import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiMessage } from '@/hooks/use-app-studio';
import { fontFaceCss, fontFamilyOf, useSaveLibraryRow, type StudioFont } from '@/hooks/use-app-studio-library';
import { FilePick, FormDialog, LibraryPanel } from './shared';

const WEIGHTS = [['400', 'Regular (400)'], ['500', 'Medium (500)'], ['700', 'Bold (700)']] as const;

function FontForm({ font, onClose }: { font: StudioFont | null; onClose: () => void }) {
    const save = useSaveLibraryRow('fonts');
    const [name, setName] = useState(font?.name ?? '');
    const [files, setFiles] = useState<Record<string, File | null>>({});
    const [agreed, setAgreed] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const picked = WEIGHTS.filter(([w]) => files[w]);

    const submit = () => {
        if (!name.trim()) return setError('Give the font a name.');
        if (!font && !files['400']) return setError('Add the Regular (400) font file.');
        if (picked.length && !agreed) return setError('Please confirm that you may use this font in the app.');
        setError(null);
        const body = new FormData();
        body.append('name', name.trim());
        if (agreed) body.append('license_confirmed', '1');
        for (const [w] of picked) body.append(`file_${w}`, files[w] as File);
        save.mutate({ id: font?.id ?? null, body }, { onSuccess: onClose, onError: (e) => setError(apiMessage(e, 'Could not save the font.')) });
    };

    return (
        <FormDialog
            title={font ? 'Edit font' : 'Add font'}
            description={font ? 'A replaced file reaches a live theme only when that theme is published again.' : 'TTF or OTF files, up to 5 MB each.'}
            error={error}
            saving={save.isPending}
            onClose={onClose}
            onSubmit={submit}
        >
            <div className="space-y-1.5">
                <Label htmlFor="font-name">Font name</Label>
                <Input id="font-name" maxLength={60} placeholder="e.g. Great Vibes" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            {WEIGHTS.map(([w, label]) => (
                <FilePick
                    key={w}
                    label={w === '400' ? label : `${label}, optional`}
                    accept=".ttf,.otf"
                    file={files[w] ?? null}
                    current={font?.files[w]?.name}
                    onPick={(f) => {
                        setFiles((all) => ({ ...all, [w]: f }));
                        if (f && !name.trim()) setName(f.name.replace(/\.[^.]+$/, '').replace(/-?(Regular|Medium|Bold)$/i, '').replace(/[^A-Za-z0-9]+/g, ' ').trim().slice(0, 60));
                    }}
                />
            ))}
            {!font || picked.length ? (
                <label className="flex items-start gap-2.5 text-sm">
                    <Checkbox className="mt-0.5" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
                    <span>I confirm that we have the right to use this font inside a mobile app.</span>
                </label>
            ) : null}
        </FormDialog>
    );
}

export default function FontsPanel() {
    return (
        <LibraryPanel
            kind="fonts"
            title="Fonts"
            description="Your own fonts for App Studio themes. Switch one off to stop offering it in the builder."
            noun="font"
            emptyText="Add a font family to use it in your themes. Until then themes use the basic fonts."
            nameOf={(f) => f.name}
            renderRow={(f) => {
                const weights = Object.keys(f.files);
                return (
                    <>
                        <style>{fontFaceCss([{ id: f.id, version: f.version, weights }])}</style>
                        <p className="text-xs text-muted-foreground">{f.name} · {weights.join(', ')} · version {f.version}</p>
                        <p className="mt-1 truncate text-2xl" style={{ fontFamily: `"${fontFamilyOf(f)}"` }}>
                            Arjun &amp; Meera <span style={{ fontWeight: 700 }}>25 Dec 2026</span>
                        </p>
                    </>
                );
            }}
            renderForm={(font, close) => <FontForm font={font} onClose={close} />}
        />
    );
}
