'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiMessage } from '@/hooks/use-app-studio';
import { fontFaceCss, iconFamilyOf, useIconGlyphs, useSaveLibraryRow, type StudioIconSet } from '@/hooks/use-app-studio-library';
import { FilePick, FormDialog, LibraryPanel } from './shared';

/** The first icons, drawn with the font itself. */
function IconRow({ set }: { set: StudioIconSet }) {
    const { data: glyphs } = useIconGlyphs(set);
    const icons = Object.entries(glyphs ?? {}).slice(0, 24);
    return (
        <>
            <style>{fontFaceCss([], set)}</style>
            <p className="font-semibold">{set.name}</p>
            <p className="text-xs text-muted-foreground">
                {set.icon_count} icons · {set.config_format === 'icomoon' ? 'IcoMoon' : 'Fontello / FlutterIcon'} · version {set.version}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xl leading-none" style={{ fontFamily: `"${iconFamilyOf(set)}"` }}>
                {icons.map(([name, code]) => <span key={name} title={name} role="img" aria-label={name}>{String.fromCodePoint(code)}</span>)}
            </div>
        </>
    );
}

function IconForm({ set, onClose }: { set: StudioIconSet | null; onClose: () => void }) {
    const save = useSaveLibraryRow('icon-sets');
    const [name, setName] = useState(set?.name ?? '');
    const [font, setFont] = useState<File | null>(null);
    const [config, setConfig] = useState<File | null>(null);
    const [error, setError] = useState<string | null>(null);

    const submit = () => {
        if (!name.trim()) return setError('Give the icon library a name.');
        if ((!set || font || config) && !(font && config)) return setError('Choose both files: the icon font and its config file.');
        setError(null);
        const body = new FormData();
        body.append('name', name.trim());
        if (font && config) {
            body.append('font', font);
            body.append('config', config);
        }
        save.mutate({ id: set?.id ?? null, body }, { onSuccess: onClose, onError: (e) => setError(apiMessage(e, 'Could not save the icon library.')) });
    };

    return (
        <FormDialog
            title={set ? 'Edit icon library' : 'Add icon library'}
            description="Make it from your SVG icons on fluttericon.com, fontello.com or icomoon.io, then upload the two files it gives you."
            error={error}
            saving={save.isPending}
            onClose={onClose}
            onSubmit={submit}
        >
            <div className="space-y-1.5">
                <Label htmlFor="icons-name">Library name</Label>
                <Input id="icons-name" maxLength={60} placeholder="e.g. Royal icons" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <FilePick label="Icon font" hint=".ttf or .otf, up to 5 MB" accept=".ttf,.otf" file={font} current={set?.font_name} onPick={setFont} />
            <FilePick label="Config file" hint="config.json (FlutterIcon, Fontello) or selection.json (IcoMoon)" accept=".json" file={config} current={set ? `${set.icon_count} icon names` : undefined} onPick={setConfig} />
        </FormDialog>
    );
}

export default function IconsPanel() {
    return (
        <LibraryPanel
            kind="icon-sets"
            title="Icon libraries"
            description="Your own icon sets. Themes can also use the built-in icons, which need no upload."
            noun="icon library"
            emptyText="Themes use the built-in icons until you add a library of your own."
            nameOf={(s) => s.name}
            renderRow={(s) => <IconRow set={s} />}
            renderForm={(set, close) => <IconForm set={set} onClose={close} />}
        />
    );
}
