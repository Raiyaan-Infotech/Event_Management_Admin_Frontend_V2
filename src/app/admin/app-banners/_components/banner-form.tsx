'use client';

/**
 * Create / edit one ad. A text ad has the settings of the website builder's Hero Section
 * (words, background, two buttons, overlay, colours, button layout, content alignment);
 * an image ad is one finished picture.
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ImageIcon, Loader2, Save, Trash2, Type, Upload } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { useLeaveGuard } from '@/components/common/use-leave-guard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { mediaApi } from '@/hooks/use-media';
import { useSaveAppBanner, type AppBanner, type BannerButton, type BannerPayload } from '@/hooks/use-app-banners';
import { isApprovalRequired } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { BuilderCountedInput, BuilderCountedTextarea } from '../../website-builder/_components/builder-field';
import { BannerPreview } from './banner-preview';

const MediaCropDialog = dynamic(() => import('@/components/common/media-crop-dialog').then((m) => m.MediaCropDialog), { ssr: false });

const LIST = '/admin/app-banners';
const OUTPUT = { width: 1200, height: 600 };
const PICTURES = ['image/jpeg', 'image/png', 'image/webp'];

/** The pages a button can open; the same names as App Studio's "Open an app page". */
const APP_PAGES = [['home', 'Home'], ['my_events', 'My Events'], ['notifications', 'Notifications'], ['scan_qr', 'Scan QR'], ['profile', 'Profile'], ['settings', 'Settings']] as const;
const LAYOUTS = [['left', 'Left'], ['center', 'Center'], ['right', 'Right'], ['space-between', 'Space between'], ['stack', 'Stacked']] as const;
const ALIGNMENTS = [['left', 'Left'], ['center', 'Center'], ['right', 'Right']] as const;

const newButton = (style: BannerButton['style'], enabled: boolean): BannerButton => ({ enabled, label: '', style, link_type: 'page', link: 'my_events' });

const startForm = (ad?: AppBanner) => ({
    type: ad?.type ?? 'text' as const,
    image_url: ad?.image_url ?? null,
    title: ad?.title ?? '',
    description: ad?.description ?? '',
    title_color: ad?.title_color ?? '#FFFFFF',
    description_color: ad?.description_color ?? '#FFFFFF',
    overlay_enabled: ad ? !!ad.overlay_enabled : true,
    overlay_color: ad?.overlay_color ?? '#000000',
    overlay_opacity: ad?.overlay_opacity ?? 60,
    /** Image ads: a tap opens the enquiry form. Saved as button 1. */
    opens_enquiry: ad?.type === 'image' && ad.button_1_json?.link_type === 'enquiry',
    button_1_json: ad?.button_1_json ?? newButton('Primary', !ad),
    button_2_json: ad?.button_2_json ?? newButton('Outline', false),
    button_layout: ad?.button_layout ?? 'left' as const,
    content_alignment: ad?.content_alignment ?? 'left' as const,
    sort_order: ad ? String(ad.sort_order) : '',
    is_active: ad ? ad.is_active !== 0 : true,
});
type Form = Omit<BannerPayload, 'sort_order' | 'title' | 'description' | 'button_1_json' | 'button_2_json'> & {
    title: string; description: string; sort_order: string; button_1_json: BannerButton; button_2_json: BannerButton; opens_enquiry: boolean;
};

const buttonProblem = (b: BannerButton, name: string) => {
    if (!b.enabled) return null;
    if (!b.label.trim()) return `Enter the text of ${name}, or switch it off.`;
    if (b.link_type === 'url' && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(b.link.trim())) return `Enter a full link that starts with https:// for ${name}.`;
    return null;
};
const problemOf = (f: Form) => {
    if (f.sort_order && !/^\d{1,4}$/.test(f.sort_order)) return 'Sort order must be a whole number from 0 to 9999.';
    if (f.type === 'image') return f.image_url ? null : 'Upload the ad image.';
    if (!f.title.trim()) return 'Enter the title.';
    return buttonProblem(f.button_1_json, 'the primary button') ?? buttonProblem(f.button_2_json, 'the secondary button');
};

export function BannerForm({ ad }: { ad?: AppBanner }) {
    const router = useRouter();
    const [start] = useState<Form>(() => startForm(ad));
    const [form, setForm] = useState<Form>(start);
    const [problem, setProblem] = useState<string | null>(null);
    const save = useSaveAppBanner(ad?.id ?? null);
    const { leave, popup } = useLeaveGuard({ dirty: !save.isSuccess && JSON.stringify(form) !== JSON.stringify(start), message: 'The changes to this ad are not saved yet.' });

    const set = (change: Partial<Form>) => { setForm((f) => ({ ...f, ...change })); setProblem(null); };

    const submit = () => {
        const wrong = problemOf(form);
        setProblem(wrong);
        if (wrong) { toast.error(wrong); return; }
        const { opens_enquiry, ...fields } = form;
        save.mutate({
            ...fields,
            ...(form.type === 'image' ? { button_1_json: opens_enquiry ? { ...newButton('Primary', true), link_type: 'enquiry' as const, link: '' } : null, button_2_json: null } : null),
            sort_order: form.sort_order === '' ? null : Number(form.sort_order),
        }, {
            onSuccess: () => router.push(LIST),
            onError: (e) => { if (isApprovalRequired(e)) router.push(LIST); },
        });
    };

    const isText = form.type === 'text';
    return (
        <>
            <PageHeader
                title={ad ? 'Edit Ad' : 'Create Ad'}
                description="Shown on the Home page of the mobile app."
                action={
                    <>
                        <Button type="button" variant="outline" onClick={() => leave(LIST)}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
                        <Button type="button" onClick={submit} disabled={save.isPending}>
                            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            {ad ? 'Save Changes' : 'Create Ad'}
                        </Button>
                    </>
                }
            />
            {problem ? <p role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-2.5 text-sm text-destructive">{problem}</p> : null}

            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                <div className="order-2 space-y-4 xl:order-1">
                    <Section title="Ad Type">
                        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Ad type">
                            {([['text', Type, 'Text', 'Title, description, buttons and a background image'], ['image', ImageIcon, 'Image', 'One ready image with its content already inside']] as const).map(([value, Icon, label, hint]) => (
                                <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={form.type === value}
                                    onClick={() => set({ type: value })}
                                    className={cn('flex items-start gap-3 rounded-lg border p-3 text-left', form.type === value ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/50')}
                                >
                                    <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                                    <span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
                                </button>
                            ))}
                        </div>
                    </Section>

                    <Section title={isText ? 'Content' : 'Ad Image'}>
                        {isText ? (
                            <>
                                <BuilderCountedInput label="Title" required value={form.title} onChange={(title) => set({ title })} maxLength={70} />
                                <BuilderCountedTextarea label="Description" value={form.description} onChange={(description) => set({ description })} maxLength={300} />
                                <p className="text-xs text-muted-foreground">The app shows the first two lines of each; the preview shows where they end.</p>
                            </>
                        ) : null}
                        <PictureField label={isText ? 'Background Image (optional)' : 'Image'} url={form.image_url} onChange={(image_url) => set({ image_url })} />
                        {isText ? null : (
                            <div className="sm:max-w-xs">
                                <Pick label="When tapped" value={form.opens_enquiry ? 'enquiry' : 'nothing'} onChange={(v) => set({ opens_enquiry: v === 'enquiry' })} options={[['nothing', 'Nothing opens'], ['enquiry', 'Open enquiry form']]} />
                            </div>
                        )}
                    </Section>

                    {isText ? (
                        <>
                            <ButtonFields title="Primary Button" button={form.button_1_json} onChange={(button_1_json) => set({ button_1_json })} />
                            <ButtonFields title="Secondary Button" button={form.button_2_json} onChange={(button_2_json) => set({ button_2_json })} />
                            <Section title="Position">
                                <Choice label="Content alignment" options={ALIGNMENTS} value={form.content_alignment} onChange={(content_alignment) => set({ content_alignment, ...(form.button_layout === form.content_alignment ? { button_layout: content_alignment } : null) })} />
                                <Choice label="Button layout" options={LAYOUTS} value={form.button_layout} onChange={(button_layout) => set({ button_layout })} />
                            </Section>
                            <Section title="Colours">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <ColourField label="Title and buttons" value={form.title_color} onChange={(title_color) => set({ title_color })} />
                                    <ColourField label="Description" value={form.description_color} onChange={(description_color) => set({ description_color })} />
                                </div>
                                {form.image_url ? (
                                    <>
                                        <div className="flex items-center justify-between gap-3">
                                            <Label htmlFor="overlay">Overlay on the background image</Label>
                                            <Switch id="overlay" checked={form.overlay_enabled as boolean} onCheckedChange={(overlay_enabled) => set({ overlay_enabled })} />
                                        </div>
                                        {form.overlay_enabled ? (
                                            <div className="grid gap-4 sm:grid-cols-2">
                                                <ColourField label="Overlay colour" value={form.overlay_color} onChange={(overlay_color) => set({ overlay_color })} />
                                                <div className="space-y-3">
                                                    <Label>Overlay opacity: {form.overlay_opacity}%</Label>
                                                    <Slider aria-label="Overlay opacity" value={[form.overlay_opacity]} onValueChange={([overlay_opacity]) => set({ overlay_opacity })} min={0} max={100} step={1} />
                                                </div>
                                            </div>
                                        ) : null}
                                    </>
                                ) : null}
                            </Section>
                        </>
                    ) : null}
                </div>

                <div className="order-1 space-y-4 xl:sticky xl:top-4 xl:order-2">
                    <Section title="Preview in the App">
                        <div className="overflow-x-auto [zoom:0.85] sm:[zoom:1]"><BannerPreview banner={form} className="mx-auto" /></div>
                    </Section>
                    <Section title="Order and Status">
                        <div className="space-y-1.5">
                            <Label htmlFor="sort_order">Sort order</Label>
                            <Input id="sort_order" inputMode="numeric" value={form.sort_order} onChange={(e) => set({ sort_order: e.target.value.trim() })} placeholder="Empty = last" maxLength={4} />
                            <p className="text-xs text-muted-foreground">The lowest number is shown first.</p>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <Label htmlFor="is_active">Show in the app</Label>
                            <Switch id="is_active" checked={form.is_active} onCheckedChange={(is_active) => set({ is_active })} />
                        </div>
                    </Section>
                </div>
            </div>
            {popup}
        </>
    );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children?: React.ReactNode }) {
    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b px-4 py-3">
                <CardTitle className="text-sm font-semibold">{title}</CardTitle>
                {action}
            </CardHeader>
            {children ? <CardContent className="space-y-4 p-4">{children}</CardContent> : null}
        </Card>
    );
}

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
    return (
        <div className="space-y-1.5">
            <Label>{label}</Label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
                {options.map(([v, text]) => (
                    <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={value === v}
                        onClick={() => onChange(v)}
                        className={cn('h-9 rounded-md border px-3 text-sm', value === v ? 'border-primary bg-primary/5 font-semibold ring-1 ring-primary' : 'border-border text-muted-foreground hover:bg-muted/50')}
                    >
                        {text}
                    </button>
                ))}
            </div>
        </div>
    );
}

function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
    return (
        <label className="block space-y-1.5">
            <span className="block text-[13px] font-semibold">{label}</span>
            <span className="flex items-center gap-2 rounded-md border border-input p-1">
                <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent" />
                <span className="font-mono text-xs">{value}</span>
            </span>
        </label>
    );
}

function ButtonFields({ title, button, onChange }: { title: string; button: BannerButton; onChange: (b: BannerButton) => void }) {
    const set = (change: Partial<BannerButton>) => onChange({ ...button, ...change });
    return (
        <Section title={title} action={<Switch checked={button.enabled} onCheckedChange={(enabled) => set({ enabled })} aria-label={`Show the ${title.toLowerCase()}`} />}>
            {button.enabled ? (
                <div className="grid gap-4 sm:grid-cols-2">
                    <BuilderCountedInput label="Button Text" required value={button.label} onChange={(label) => set({ label })} maxLength={30} />
                    <Pick label="Style" value={button.style} onChange={(style) => set({ style: style as BannerButton['style'] })} options={[['Primary', 'Primary (filled)'], ['Outline', 'Outline'], ['Ghost', 'Ghost (text only)']]} />
                    <Pick
                        label="Opens"
                        value={button.link_type}
                        onChange={(type) => set({ link_type: type as BannerButton['link_type'], link: type === 'page' ? 'my_events' : '' })}
                        options={[['enquiry', 'Open enquiry form'], ['page', 'A page of the app'], ['url', 'A web link']]}
                    />
                    {button.link_type === 'page'
                        ? <Pick label="App Page" value={button.link} onChange={(link) => set({ link })} options={APP_PAGES} />
                        : button.link_type === 'enquiry'
                            ? <p className="self-center text-xs text-muted-foreground">The person sends event category, date and location. It arrives in Lead Management.</p>
                            : <BuilderCountedInput label="Web Link" required placeholder="https://" value={button.link} onChange={(link) => set({ link })} maxLength={500} showCount={false} />}
                </div>
            ) : null}
        </Section>
    );
}

function Pick({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
    return (
        <div className="space-y-1">
            <span className="block text-xs font-semibold text-muted-foreground">{label}</span>
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger aria-label={label} className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{options.map(([v, text]) => <SelectItem key={v} value={v}>{text}</SelectItem>)}</SelectContent>
            </Select>
        </div>
    );
}

/** Pick → crop to the ad's 2:1 shape → upload. */
function PictureField({ label, url, onChange }: { label: string; url: string | null; onChange: (url: string | null) => void }) {
    const [picked, setPicked] = useState<{ src: string; name: string; mime: string } | null>(null);
    const [busy, setBusy] = useState(false);

    const pick = (file?: File) => {
        if (!file) return;
        if (!PICTURES.includes(file.type)) { toast.error('Please choose a JPG, PNG or WebP image.'); return; }
        const reader = new FileReader();
        reader.onload = () => setPicked({ src: reader.result as string, name: file.name, mime: file.type });
        reader.readAsDataURL(file);
    };
    const upload = async (file: File) => {
        setBusy(true);
        try {
            onChange((await mediaApi.upload(file, 'app-banners')).url);
            setPicked(null);
        } catch (e) {
            const err = e as Error & { response?: { data?: { message?: string } } };
            if (!isApprovalRequired(e)) toast.error(err.response?.data?.message || 'The image could not be uploaded. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-1.5">
            <Label>{label}</Label>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border p-3">
                {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="" className="h-16 w-32 rounded-md border border-border object-cover" />
                ) : null}
                <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                        <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
                            <Upload className="mr-2 h-4 w-4" />
                            {url ? 'Replace' : 'Upload image'}
                            <input type="file" accept={PICTURES.join(',')} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                    </Button>
                    {url ? <Button type="button" variant="outline" size="sm" className="text-destructive" onClick={() => onChange(null)}><Trash2 className="mr-2 h-4 w-4" />Remove</Button> : null}
                </div>
                <p className="w-full text-xs text-muted-foreground">JPG, PNG or WebP. Best size {OUTPUT.width} × {OUTPUT.height} px (twice as wide as high); other shapes are cropped to it.</p>
            </div>
            {picked ? (
                <MediaCropDialog open imageUrl={picked.src} fileName={picked.name} mimeType={picked.mime} output={OUTPUT} isSaving={busy} onClose={() => { if (!busy) setPicked(null); }} onCropped={(file) => void upload(file)} />
            ) : null}
        </div>
    );
}
