'use client';

/**
 * Create / edit one ad. A text ad has the settings of the website builder's Hero Section
 * (words, background, two buttons, overlay, colours, button layout, content alignment);
 * an image ad is one finished picture. Each setting stands in the card of what it changes; the
 * phone beside them stays in view while the cards scroll.
 */

import { useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ImageIcon, Loader2, Save, Trash2, Type, Upload, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { useLeaveGuard } from '@/components/common/use-leave-guard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { mediaApi } from '@/hooks/use-media';
import { TRANSITIONS, useSaveAppBanner, type AppBanner, type BannerButton, type BannerPayload } from '@/hooks/use-app-banners';
import { isApprovalRequired } from '@/lib/api-client';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { BuilderCountedInput, BuilderCountedTextarea } from '../../website-builder/_components/builder-field';
import { PhonePreview } from './phone-preview';

const MediaCropDialog = dynamic(() => import('@/components/common/media-crop-dialog').then((m) => m.MediaCropDialog), { ssr: false });

const LIST = '/admin/app-banners';
const OUTPUT = { width: 1200, height: 600 };
/** The backend has the same limits. An older ad may be longer: it stays until its words are changed. */
const TITLE_MAX = 50;
const DESCRIPTION_MAX = 150;
const PICTURES = ['image/jpeg', 'image/png', 'image/webp'];

/** The pages a button can open; the same names as App Studio's "Open an app page". */
const APP_PAGES = [['home', 'Home'], ['my_events', 'My Events'], ['notifications', 'Notifications'], ['scan_qr', 'Scan QR'], ['profile', 'Profile'], ['settings', 'Settings']] as const;
const LAYOUTS = [['left', 'Left'], ['center', 'Center'], ['right', 'Right'], ['space-between', 'Apart'], ['stack', 'Stacked']] as const;
const TYPES = [['text', 'Text', Type], ['image', 'Image', ImageIcon]] as const;
const ALIGNMENTS = [['left', 'Left'], ['center', 'Center'], ['right', 'Right']] as const;

/** The label look of BuilderCountedInput, for the fields that are not one. */
const LABEL = 'block text-xs font-semibold text-muted-foreground';
const SWATCH = 'cursor-pointer rounded border-0 bg-transparent';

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
    transition: ad?.transition ?? 'slide' as const,
    sort_order: ad ? String(ad.sort_order) : '',
    is_active: ad ? ad.is_active !== 0 : true,
});
type Form = Omit<BannerPayload, 'sort_order' | 'title' | 'description' | 'button_1_json' | 'button_2_json'> & {
    title: string; description: string; sort_order: string; button_1_json: BannerButton; button_2_json: BannerButton; opens_enquiry: boolean;
};

/** A fourth line goes on in the third. */
const threeLines = (s: string) => s.split('\n').reduce((all, line, i) => all + (i === 0 ? '' : i < 3 ? '\n' : ' ') + line, '');

const buttonProblem = (b: BannerButton, name: string) => {
    if (!b.enabled) return null;
    if (!b.label.trim()) return `Enter the text of ${name}, or switch it off.`;
    if (b.link_type === 'url' && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(b.link.trim())) return `Enter a full link that starts with https:// for ${name}.`;
    return null;
};
const problemOf = (f: Form, start: Form) => {
    if (f.sort_order && !/^\d{1,4}$/.test(f.sort_order)) return 'Sort order must be a whole number from 0 to 9999.';
    if (f.type === 'image') return f.image_url ? null : 'Upload the ad image.';
    if (!f.title.trim()) return 'Enter the title.';
    if (f.title !== start.title && f.title.trim().length > TITLE_MAX) return `The title can have at most ${TITLE_MAX} characters.`;
    if (f.description !== start.description && f.description.trim().length > DESCRIPTION_MAX) return `The description can have at most ${DESCRIPTION_MAX} characters.`;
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
        const wrong = problemOf(form, start);
        setProblem(wrong);
        if (wrong) return;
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
                className="gap-3 pb-3 pt-0"
                action={
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {problem ? <p role="alert" className="w-full rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive sm:w-auto">{problem}</p> : null}
                        <Button type="button" variant="outline" onClick={() => leave(LIST)}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
                        <Button type="button" onClick={submit} disabled={save.isPending}>
                            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            {ad ? 'Save Changes' : 'Create Ad'}
                        </Button>
                    </div>
                }
            />

            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 xl:grid-cols-[minmax(0,1fr)_370px]">
                <div className="order-2 space-y-3 xl:order-none">
                    <Section title="Ad">
                        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                            <Choice label="Ad type" options={TYPES} value={form.type} onChange={(type) => set({ type })} className="w-full sm:w-48" />
                            <Choice label="Transition" options={TRANSITIONS} value={form.transition} onChange={(transition) => set({ transition })} className="w-full sm:w-60" />
                            <div className="w-28 space-y-1">
                                <label htmlFor="sort_order" className={LABEL}>Sort order</label>
                                <Input id="sort_order" inputMode="numeric" value={form.sort_order} onChange={(e) => set({ sort_order: e.target.value.trim() })} placeholder="Empty = last" title="The lowest number is shown first." maxLength={4} className="h-9 text-xs" />
                            </div>
                            <div className="space-y-1">
                                <label htmlFor="is_active" className={LABEL}>Show in the app</label>
                                <div className="flex h-9 items-center"><Switch id="is_active" checked={form.is_active} onCheckedChange={(is_active) => set({ is_active })} /></div>
                            </div>
                        </div>
                    </Section>

                    {isText ? (
                        <Section title="Text">
                            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
                                <BuilderCountedInput label="Title" required value={form.title} onChange={(title) => set({ title })} maxLength={TITLE_MAX} />
                                <ColourField label="Title colour" value={form.title_color} onChange={(title_color) => set({ title_color })} />
                                <BuilderCountedTextarea label="Description (up to 3 lines)" value={form.description} onChange={(description) => set({ description: threeLines(description) })} maxLength={DESCRIPTION_MAX} rows={3} textareaClassName="min-h-[104px]" />
                                <div className="space-y-3">
                                    <ColourField label="Description colour" value={form.description_color} onChange={(description_color) => set({ description_color })} />
                                    <Choice label="Text position" options={ALIGNMENTS} value={form.content_alignment} onChange={(content_alignment) => set({ content_alignment, ...(form.button_layout === form.content_alignment ? { button_layout: content_alignment } : null) })} />
                                </div>
                            </div>
                        </Section>
                    ) : null}

                    <Section title={isText ? 'Background image (optional)' : 'Image'}>
                        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
                            <PictureField url={form.image_url} onChange={(image_url) => set({ image_url })} />
                            {!isText ? (
                                <Pick label="When tapped" value={form.opens_enquiry ? 'enquiry' : 'nothing'} onChange={(v) => set({ opens_enquiry: v === 'enquiry' })} options={[['nothing', 'Nothing opens'], ['enquiry', 'Open enquiry form']]} />
                            ) : form.image_url ? (
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label htmlFor="overlay" className={LABEL}>Image overlay</label>
                                        <div className="flex h-9 items-center gap-2">
                                            <Switch id="overlay" checked={form.overlay_enabled as boolean} onCheckedChange={(overlay_enabled) => set({ overlay_enabled })} />
                                            {form.overlay_enabled ? <input type="color" aria-label="Overlay colour" title="Overlay colour" value={form.overlay_color} onChange={(e) => set({ overlay_color: e.target.value.toUpperCase() })} className={cn(SWATCH, 'h-9 w-12')} /> : null}
                                        </div>
                                    </div>
                                    {form.overlay_enabled ? (
                                        <div className="space-y-1">
                                            <span className={LABEL}>Overlay opacity: {form.overlay_opacity}%</span>
                                            <div className="flex h-9 items-center"><Slider aria-label="Overlay opacity" value={[form.overlay_opacity]} onValueChange={([overlay_opacity]) => set({ overlay_opacity })} min={0} max={100} step={1} /></div>
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                    </Section>

                    {isText ? (
                        <Section title="Buttons" note="Buttons use the title colour.">
                            <div className="space-y-3">
                                <ButtonFields title="Primary button" button={form.button_1_json} onChange={(button_1_json) => set({ button_1_json })} />
                                <ButtonFields title="Secondary button" button={form.button_2_json} onChange={(button_2_json) => set({ button_2_json })} />
                                {form.button_1_json.enabled || form.button_2_json.enabled ? (
                                    <Choice label="Button position" options={LAYOUTS} value={form.button_layout} onChange={(button_layout) => set({ button_layout })} className="sm:max-w-md" />
                                ) : null}
                            </div>
                        </Section>
                    ) : null}
                </div>

                {/* data-sticky-side: the admin layout lets it stick. */}
                <Card data-sticky-side className="order-1 p-3 xl:sticky xl:top-[69px] xl:order-none"><PhonePreview banner={form} /></Card>
            </div>
            {popup}
        </>
    );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
    return (
        <Card className="p-3">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                <h2 className="text-sm font-semibold">{title}</h2>
                {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
            </div>
            {children}
        </Card>
    );
}

function Choice<T extends string>({ label, options, value, onChange, className }: { label: string; options: readonly (readonly [T, string, LucideIcon?])[]; value: T; onChange: (v: T) => void; className?: string }) {
    return (
        <div className={cn('space-y-1', className)}>
            <span className={LABEL}>{label}</span>
            <div className="flex h-9 overflow-hidden rounded-md border border-input" role="radiogroup" aria-label={label}>
                {options.map(([v, text, Icon]) => (
                    <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={value === v}
                        onClick={() => onChange(v)}
                        className={cn('flex min-w-0 flex-1 items-center justify-center gap-1.5 border-l border-input px-1.5 text-xs font-semibold first:border-l-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', value === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/50')}
                    >
                        {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
                        {text}
                    </button>
                ))}
            </div>
        </div>
    );
}

function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
    return (
        <label className="block space-y-1">
            <span className={LABEL}>{label}</span>
            <span className="flex h-9 items-center gap-2 rounded-md border border-input px-1">
                <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className={cn(SWATCH, 'h-7 w-9')} />
                <span className="font-mono text-xs">{value}</span>
            </span>
        </label>
    );
}

/** One button on one row: on/off, text, style, what it opens. */
function ButtonFields({ title, button, onChange }: { title: string; button: BannerButton; onChange: (b: BannerButton) => void }) {
    const set = (change: Partial<BannerButton>) => onChange({ ...button, ...change });
    return (
        <div className="grid grid-cols-2 gap-x-2 gap-y-3 md:grid-cols-[112px_minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)]">
            <div className="col-span-2 space-y-1 md:col-span-1">
                <span className={cn(LABEL, 'whitespace-nowrap')}>{title}</span>
                <div className="flex h-9 items-center"><Switch checked={button.enabled} onCheckedChange={(enabled) => set({ enabled })} aria-label={`Show the ${title.toLowerCase()}`} /></div>
            </div>
            {button.enabled ? (
                <>
                    <BuilderCountedInput label="Button text" required value={button.label} onChange={(label) => set({ label })} maxLength={30} />
                    <Pick label="Style" value={button.style} onChange={(style) => set({ style: style as BannerButton['style'] })} options={[['Primary', 'Filled'], ['Outline', 'Outline'], ['Ghost', 'Text only']]} />
                    <Pick
                        label="Opens"
                        value={button.link_type}
                        onChange={(type) => set({ link_type: type as BannerButton['link_type'], link: type === 'page' ? 'my_events' : '' })}
                        options={[['enquiry', 'Enquiry form'], ['page', 'App page'], ['url', 'Web link']]}
                    />
                    {button.link_type === 'page'
                        ? <Pick label="App page" value={button.link} onChange={(link) => set({ link })} options={APP_PAGES} />
                        : button.link_type === 'enquiry'
                            ? <p className="self-end pb-0.5 text-xs leading-4 text-muted-foreground">Arrives in Lead Management</p>
                            : <BuilderCountedInput label="Web link" required placeholder="https://" value={button.link} onChange={(link) => set({ link })} maxLength={500} showCount={false} />}
                </>
            ) : null}
        </div>
    );
}

function Pick({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
    return (
        <div className="space-y-1">
            <span className={LABEL}>{label}</span>
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger aria-label={label} className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{options.map(([v, text]) => <SelectItem key={v} value={v}>{text}</SelectItem>)}</SelectContent>
            </Select>
        </div>
    );
}

/** Pick → crop to the ad's 2:1 shape → upload. */
function PictureField({ url, onChange }: { url: string | null; onChange: (url: string | null) => void }) {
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
        <div>
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border p-2">
                {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="" className="h-[70px] w-[120px] rounded-md border border-border object-cover" />
                ) : null}
                <div className={cn('flex gap-1.5', url && 'flex-col')}>
                    <Button asChild variant="outline" size="sm">
                        <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
                            <Upload className="mr-1.5 h-4 w-4" />
                            {url ? 'Replace' : 'Upload image'}
                            <input type="file" accept={PICTURES.join(',')} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                    </Button>
                    {url ? <Button type="button" variant="outline" size="sm" className="text-destructive" onClick={() => onChange(null)}><Trash2 className="mr-1.5 h-4 w-4" />Remove</Button> : null}
                </div>
                <p className="w-full text-xs leading-4 text-muted-foreground">JPG, PNG or WebP, best {OUTPUT.width} × {OUTPUT.height} px. Other shapes are cropped.</p>
            </div>
            {picked ? (
                <MediaCropDialog open imageUrl={picked.src} fileName={picked.name} mimeType={picked.mime} output={OUTPUT} isSaving={busy} onClose={() => { if (!busy) setPicked(null); }} onCropped={(file) => void upload(file)} />
            ) : null}
        </div>
    );
}
