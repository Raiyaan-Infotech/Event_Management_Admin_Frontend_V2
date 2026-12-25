'use client';

/**
 * Create Theme (2026-12-23): the theme's details and its JSON. Next makes a theme with exactly
 * that design (or nothing) and opens it in the App Studio tab of Edit Theme. Theme ID, default
 * and organizer selection are in its Content tab. Multi Day (2026-12-24): a JSON with a screen for
 * each of the 7 days.
 */

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Layers, Loader2, Settings } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEventCategories } from '@/hooks/use-menu-management';
import { useCreateStudioTheme, type ThemeScreenType } from '@/hooks/use-home-screen-templates';
import { useAppStudioCatalog } from '@/hooks/use-app-studio';
import { ThemeAssets, draftLook } from '../../app-studio/_components/theme-assets';
import { ThemeJsonField, useThemeJson } from './theme-json';
import { DescriptionField, DisplayOrderField, FieldLabel, SectionTitle, ThemeStatusField, ThemeTypeField, isDisplayOrder } from './theme-fields';
import { themeRoutes } from './theme-ui';

export function CreateThemeForm() {
    const router = useRouter();
    const [name, setName] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [description, setDescription] = useState('');
    const [order, setOrder] = useState('1');
    const [status, setStatus] = useState<1 | 0>(1);
    const [type, setType] = useState<ThemeScreenType>('single');
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    const json = useThemeJson();
    const { data: catalog } = useAppStudioCatalog();
    // Before there is a JSON: what a theme gets when its JSON names nothing else.
    const chosen = json.ready ? json.check?.design : null;
    const starts = chosen ?? (catalog?.library ? { theme: catalog.library } : null);
    // Set at once, unlike state: the second click of a double click must not send again.
    const sent = useRef(false);
    const { data: categories, isLoading, isError } = useEventCategories({ limit: 200, is_active: 1 });

    const create = useCreateStudioTheme({
        // In place of this page: the browser's Back then goes to the list, not to a form that
        // would make a second theme.
        onCreated: (theme) => router.replace(`${themeRoutes.edit(theme.id, 'themes', 'studio')}&new=1`),
        onPending: () => setPending(true),
        onFailed: (message, problems) => {
            sent.current = false;
            // Problems of the JSON belong next to it; anything else (a name in use) at the button.
            if (problems.length) json.refuse(problems); else setError(message);
        },
    });
    const busy = create.isPending || create.isSuccess;
    const screens = (json.check?.design?.screens ?? []) as { day?: number }[];
    const wrongType = json.ready && screens.some((s) => s.day) !== (type === 'multi');
    const missing = [!name.trim() && 'a theme name', !categoryId && 'an event category', !isDisplayOrder(order) && 'a display order', !json.ready && 'a good theme JSON', wrongType && (type === 'multi' ? 'a JSON with a screen for each day' : 'the Multi Day type for this JSON')].filter(Boolean);
    const toList = () => router.push(themeRoutes.list);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (sent.current || missing.length) return;
        sent.current = true;
        setError('');
        create.mutate({
            name: name.trim(),
            event_category_id: Number(categoryId),
            description: description.trim() || null,
            screen_type: type,
            sort_order: Number(order),
            is_active: status,
            schema: json.text,
        });
    };

    if (pending) {
        return (
            <>
                <PageHeader title="Create Theme" />
                <Card className="max-w-2xl p-5" role="status">
                    <p className="font-semibold">Sent for approval</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        An approver has to accept &ldquo;{name.trim()}&rdquo; first. Until then it is in the list as Pending.
                    </p>
                    <Button type="button" className="mt-4" onClick={toList}>Back to Themes List</Button>
                </Card>
            </>
        );
    }

    return (
        <form onSubmit={submit} noValidate>
            <PageHeader title="Create Theme" description="Fill in the theme details and upload its JSON. Next opens the theme in App Studio." />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <Card className="h-fit min-w-0 space-y-5 p-4">
                    <SectionTitle icon={Layers}>Theme Information</SectionTitle>
                    <div className="grid grid-cols-1 gap-4 px-1 sm:grid-cols-2">
                        <div className="min-w-0">
                            <FieldLabel htmlFor="theme-name" required>Theme Name</FieldLabel>
                            <Input
                                id="theme-name"
                                value={name}
                                maxLength={120}
                                autoFocus
                                aria-required
                                disabled={busy}
                                onChange={(e) => { setName(e.target.value); setError(''); }}
                                placeholder="e.g. Royal Wedding Elegant"
                            />
                        </div>
                        <div className="min-w-0">
                            <FieldLabel htmlFor="theme-category" required>Event Category</FieldLabel>
                            <Select value={categoryId} disabled={busy} onValueChange={(v) => { setCategoryId(v); setError(''); }}>
                                <SelectTrigger id="theme-category">
                                    <SelectValue placeholder={isLoading ? 'Loading…' : 'Select event category'} />
                                </SelectTrigger>
                                <SelectContent>
                                    {(categories?.data ?? []).map((c) => (
                                        <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {isError ? (
                                <p role="alert" className="mt-1 text-xs text-destructive">The event categories could not be loaded. If this stays, ask your admin for access to Event Categories.</p>
                            ) : null}
                        </div>
                        <DescriptionField value={description} optional disabled={busy} onChange={setDescription} />
                        <ThemeTypeField
                            value={type}
                            locked={busy}
                            note={wrongType ? (type === 'multi' ? 'This JSON has one screen for all days. Choose Single Day, or upload a JSON with 7 day screens.' : 'This JSON has a screen for each day. Choose Multi Day.') : undefined}
                            onChange={(v) => { setType(v); setError(''); }}
                        />
                    </div>
                    <SectionTitle icon={Settings}>Theme Display & Settings</SectionTitle>
                    <div className="grid grid-cols-1 gap-4 px-1 sm:grid-cols-2">
                        <DisplayOrderField value={order} disabled={busy} onChange={setOrder} />
                        <ThemeStatusField value={status} disabled={busy} onChange={setStatus} />
                    </div>
                </Card>
                <div className="min-w-0 space-y-4">
                    <Card className="min-w-0 p-4"><ThemeJsonField json={json} disabled={busy} required /></Card>
                    {catalog && starts ? (
                        <ThemeAssets
                            look={draftLook(starts, catalog)}
                            note={chosen ? 'This theme will use these. Change them in App Studio after Next.' : 'A new theme starts with these from the project library, unless its JSON names others.'}
                        />
                    ) : null}
                </div>
            </div>

            {error ? <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <Button type="button" variant="outline" disabled={busy} onClick={toList}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Themes List
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                    {missing.length && !busy ? <p id="next-needs" className="text-xs text-muted-foreground">Still needed: {missing.join(', ')}.</p> : null}
                    <Button type="button" variant="outline" disabled={busy} onClick={toList}>Cancel</Button>
                    <Button type="submit" disabled={busy || missing.length > 0} aria-describedby={missing.length ? 'next-needs' : undefined}>
                        {busy ? 'Creating…' : 'Next'}
                        {busy ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <ArrowRight className="ml-2 h-4 w-4" />}
                    </Button>
                </div>
            </div>
        </form>
    );
}
