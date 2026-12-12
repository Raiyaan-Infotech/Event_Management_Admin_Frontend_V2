'use client';

/**
 * Create / Edit Home Screen Theme (designs 01 Create + 02 Theme Edit, 2026-12-11).
 *
 * Create: Theme Information + Theme Display & Settings on the left, the Theme
 * Screenshot upload with its phone preview on the right.
 * Edit: the Theme ID is locked (events and the app refer to it); the screenshot
 * section shows the current one and an optional replacement; the right side is
 * the live Theme Preview.
 *
 * Theme Type (Jamal, 2026-12-12): Single Day = one screenshot, as before. Multi Day =
 * one screenshot per event day, Day 1 to Day 7 (a multi-day event is at most 7 days),
 * uploaded in order with no gap; Day 1 is the theme's main screenshot everywhere.
 * The type is locked while events use the theme.
 *
 * Seeded from `initial` once (the edit page remounts this with a `key`).
 */

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from '@/lib/toast';
import {
    UploadCloud, Upload, Save, Loader2, Info, Layers, Settings, Smartphone, Trash2, CheckCircle2,
    ArrowLeft, Eye, Image as ImageIcon, FileText, Pencil, Plus, RefreshCw,
} from 'lucide-react';
import { PageHeader } from '@/components/common/page-header';
import { PageLoader } from '@/components/common/page-loader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { mediaApi } from '@/hooks/use-media';
import { useEventCategories } from '@/hooks/use-menu-management';
import {
    useCreateHomeScreenTemplate,
    useHomeScreenTemplates,
    useUpdateHomeScreenTemplate,
    MAX_THEME_DAYS,
    type HomeScreenTemplate,
    type ThemeDayImage,
    type ThemeScreenType,
} from '@/hooks/use-home-screen-templates';
import { ThemePhone, formatSize, themeRoutes } from './theme-ui';

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const DESC_MAX = 250;
const CODE_RE = /^THM-\d{3,6}$/;

type FormState = {
    theme_code: string;
    screen_type: ThemeScreenType;
    /** Multi Day: Day 1..N, in order, no gap. */
    day_images: ThemeDayImage[];
    name: string;
    event_category_id: string;
    description: string;
    sort_order: string;
    is_active: 1 | 0;
    is_default: boolean;
    show_to_organizer: boolean;
    image_url: string;
    image_name: string;
    image_size: number | null;
};

const fromInitial = (row?: HomeScreenTemplate | null): FormState => ({
    theme_code: row?.theme_code ?? '',
    screen_type: row?.screen_type === 'multi' ? 'multi' : 'single',
    day_images: row?.screen_type === 'multi' ? [...(row.day_images ?? [])].sort((a, b) => a.day - b.day) : [],
    name: row?.name ?? '',
    event_category_id: row?.event_category_id ? String(row.event_category_id) : '',
    description: row?.description ?? '',
    sort_order: String(row?.sort_order ?? 1),
    is_active: row ? (Number(row.is_active) === 0 ? 0 : 1) : 1,
    is_default: Number(row?.is_default) === 1,
    show_to_organizer: row ? Number(row.show_to_organizer) === 1 : true,
    image_url: row?.image_url ?? '',
    image_name: row?.image_name ?? '',
    image_size: row?.image_size ?? null,
});

/** The next free Theme ID after the highest one listed ("THM-010" -> "THM-011"). */
const nextCode = (code?: string | null) => {
    const m = /^THM-(\d+)$/.exec(code || '');
    return `THM-${String((m ? Number(m[1]) : 0) + 1).padStart(3, '0')}`;
};

function FieldLabel({ children, htmlFor, required, hint }: { children: React.ReactNode; htmlFor?: string; required?: boolean; hint?: string }) {
    return (
        <Label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
            {children}
            {required ? <span className="text-destructive">*</span> : null}
            {hint ? <span title={hint} className="text-muted-foreground"><Info className="h-3.5 w-3.5" /></span> : null}
        </Label>
    );
}

function SectionTitle({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
    return (
        <h2 className="flex items-center gap-2.5 rounded-lg bg-primary/5 px-4 py-2.5 text-base font-bold text-primary">
            <Icon className="h-5 w-5" />
            {children}
        </h2>
    );
}

export function HomeScreenTemplateForm({ initial }: { initial?: HomeScreenTemplate | null }) {
    const router = useRouter();
    const isEdit = !!initial;

    const [form, setForm] = useState<FormState>(() => fromInitial(initial));
    const [errors, setErrors] = useState<Record<string, boolean>>({});
    const [uploading, setUploading] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [localUrl, setLocalUrl] = useState<string | null>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    // Multi Day: which day the picker uploads into, and which day the big phone shows.
    const dayInput = useRef<HTMLInputElement>(null);
    const [uploadDay, setUploadDay] = useState<number | null>(null);
    const [shownDay, setShownDay] = useState(1);
    const isMulti = form.screen_type === 'multi';
    // The type is fixed while events use the theme (server refuses it too).
    const typeLocked = isEdit && (initial?.assigned_events ?? 0) > 0;
    // The saved default theme: its default tick is locked (server refuses unticking it).
    const wasDefault = isEdit && Number(initial?.is_default) === 1;

    useEffect(() => () => { if (localUrl) URL.revokeObjectURL(localUrl); }, [localUrl]);

    const { data: eventCategories } = useEventCategories({ limit: 200, is_active: 1 });
    // Create: suggest the next Theme ID after the highest one in use.
    const { data: lastCode } = useHomeScreenTemplates(isEdit ? undefined : { limit: 1, sort_by: 'theme_code', sort_order: 'DESC' });
    const suggested = !isEdit && lastCode ? nextCode(lastCode.data[0]?.theme_code) : '';
    const [codeTouched, setCodeTouched] = useState(false);
    const themeCode = isEdit || codeTouched ? form.theme_code : (form.theme_code || suggested);

    const backToList = () => router.push(themeRoutes.list);
    const createTpl = useCreateHomeScreenTemplate(backToList);
    const updateTpl = useUpdateHomeScreenTemplate(backToList);
    const busy = createTpl.isPending || updateTpl.isPending;

    const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => ({ ...prev, [key]: false }));
    };

    const checkFile = (file: File) => {
        if (!ACCEPT.includes(file.type)) {
            toast.error('Please choose a PNG, JPG or WebP image.');
            return false;
        }
        if (file.size > MAX_BYTES) {
            toast.error('The screenshot must be 5 MB or smaller.');
            return false;
        }
        return true;
    };

    /** Multi Day: upload into Day `day` (replace it, or add the next day). */
    const handleDayFile = async (file: File, day: number) => {
        if (!checkFile(file)) return;
        setUploading(true);
        try {
            const result = await mediaApi.upload(file, 'home-screen-themes');
            const entry: ThemeDayImage = { day, image_url: result.url, image_name: file.name, image_size: file.size };
            setForm((prev) => ({
                ...prev,
                day_images: [...prev.day_images.filter((d) => d.day !== day), entry].sort((a, b) => a.day - b.day),
            }));
            setErrors((prev) => ({ ...prev, day_images: false }));
            setShownDay(day);
            toast.success(`Day ${day} background uploaded`);
        } catch (error: any) {
            toast.error(error?.response?.data?.message || error?.message || 'Upload failed');
        } finally {
            setUploading(false);
            setUploadDay(null);
            if (dayInput.current) dayInput.current.value = '';
        }
    };

    const pickDayFile = (day: number) => {
        setUploadDay(day);
        dayInput.current?.click();
    };

    /** Only the LAST day can be removed, so the days never have a gap. */
    const removeLastDay = () => {
        setForm((prev) => {
            const next = prev.day_images.slice(0, -1);
            setShownDay((d) => Math.min(d, Math.max(1, next.length)));
            return { ...prev, day_images: next };
        });
    };

    const handleFile = async (file: File) => {
        if (!checkFile(file)) return;
        setUploading(true);
        try {
            const result = await mediaApi.upload(file, 'home-screen-themes');
            setLocalUrl(URL.createObjectURL(file));
            setForm((prev) => ({ ...prev, image_url: result.url, image_name: file.name, image_size: file.size }));
            setErrors((prev) => ({ ...prev, image_url: false }));
            toast.success('Screenshot uploaded');
        } catch (error: any) {
            toast.error(error?.response?.data?.message || error?.message || 'Upload failed');
        } finally {
            setUploading(false);
            if (fileInput.current) fileInput.current.value = '';
        }
    };

    const removeImage = () => {
        setLocalUrl(null);
        setForm((prev) => ({
            ...prev,
            image_url: isEdit ? initial?.image_url ?? '' : '',
            image_name: isEdit ? initial?.image_name ?? '' : '',
            image_size: isEdit ? initial?.image_size ?? null : null,
        }));
    };

    const save = () => {
        const code = themeCode.trim().toUpperCase();
        const next: Record<string, boolean> = {
            theme_code: !isEdit && !CODE_RE.test(code),
            name: !form.name.trim(),
            event_category_id: !form.event_category_id,
            sort_order: form.sort_order === '' || Number(form.sort_order) < 0,
            image_url: !isMulti && !form.image_url,
            day_images: isMulti && form.day_images.length < 2,
        };
        setErrors(next);
        if (next.theme_code && code) {
            toast.error('Theme ID must look like THM-001.');
            return;
        }
        if (next.day_images && Object.entries(next).every(([k, v]) => k === 'day_images' || !v)) {
            toast.error('A Multi Day theme needs at least the Day 1 and Day 2 background images.');
            return;
        }
        if (Object.values(next).some(Boolean)) {
            toast.error('Please fill all mandatory fields.');
            return;
        }
        const payload = {
            ...(isEdit ? {} : { theme_code: code }),
            name: form.name.trim(),
            event_category_id: Number(form.event_category_id),
            description: form.description.trim() || null,
            sort_order: Number(form.sort_order) || 0,
            is_active: form.is_active,
            is_default: form.is_default ? 1 : 0,
            show_to_organizer: form.show_to_organizer ? 1 : 0,
            screen_type: form.screen_type,
            // Multi Day: the server makes Day 1 the main screenshot.
            ...(isMulti
                ? { day_images: form.day_images }
                : { day_images: null, image_url: form.image_url, image_name: form.image_name || null, image_size: form.image_size }),
        };
        if (isEdit && initial) updateTpl.mutate({ id: initial.id, data: payload });
        else createTpl.mutate(payload);
    };

    const previewSrc = localUrl || form.image_url || null;
    const fileRow = form.image_url ? (
        <div className="flex items-center gap-3 rounded-lg border border-border p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewSrc ?? ''} alt="" className="h-10 w-8 shrink-0 rounded object-cover object-top" />
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={form.image_name}>{form.image_name || 'Theme screenshot'}</p>
                <p className="text-xs text-muted-foreground">{formatSize(form.image_size)}</p>
            </div>
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
            {(!isEdit || localUrl) ? (
                <button type="button" onClick={removeImage} aria-label="Remove screenshot" className="rounded p-1 text-destructive hover:bg-destructive/10">
                    <Trash2 className="h-4 w-4" />
                </button>
            ) : null}
        </div>
    ) : null;

    const hiddenInput = (
        <input
            ref={fileInput}
            type="file"
            accept={ACCEPT.join(',')}
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />
    );

    const hiddenDayInput = (
        <input
            ref={dayInput}
            type="file"
            accept={ACCEPT.join(',')}
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f && uploadDay) handleDayFile(f, uploadDay); }}
        />
    );

    // Multi Day: the screenshot the big phone shows, and the next day that can be added.
    const shownImage = form.day_images.find((d) => d.day === shownDay) ?? form.day_images[0] ?? null;
    const nextDay = form.day_images.length + 1;
    const dayPanel = (
        <>
            <SectionTitle icon={Layers}>Day Background Images <span className="text-destructive">*</span></SectionTitle>
            <p className="mt-2 px-1 text-xs text-muted-foreground">
                One background image per event day, Day 1 to Day {MAX_THEME_DAYS}. Upload them in order — at least Day 1 and Day 2.
                Upload plain background art only — not a full home screen design. The app draws the names, date and menu on top. Organizers see Day 1 on the theme card; a 3-day event uses Days 1–3.
            </p>
            <div className="mt-4 flex justify-center">
                {shownImage ? (
                    <div className="flex flex-col items-center gap-2">
                        <ThemePhone src={shownImage.image_url} size={210} />
                        <span className="rounded-full bg-primary/10 px-3 py-0.5 text-xs font-semibold text-primary">Day {shownImage.day} of {form.day_images.length}</span>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => pickDayFile(1)}
                        className={cn(
                            'flex aspect-[9/19] w-[210px] flex-col items-center justify-center gap-2 rounded-[30px] border-2 border-dashed text-center',
                            errors.day_images ? 'border-destructive' : 'border-border',
                        )}
                    >
                        {uploading ? <Loader2 className="h-8 w-8 animate-spin text-primary" /> : <UploadCloud className="h-8 w-8 text-primary" />}
                        <span className="px-4 text-sm text-muted-foreground">Upload the Day 1 background image</span>
                    </button>
                )}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2">
                {Array.from({ length: MAX_THEME_DAYS }, (_, i) => i + 1).map((day) => {
                    const img = form.day_images.find((d) => d.day === day);
                    const canAdd = day === nextDay;
                    const isLast = !!img && day === form.day_images.length;
                    const loadingHere = uploading && uploadDay === day;
                    return (
                        <div key={day} className="flex min-w-0 flex-col items-center gap-1">
                            {img ? (
                                <button
                                    type="button"
                                    onClick={() => setShownDay(day)}
                                    aria-label={`Show Day ${day}`}
                                    className={cn('relative w-full overflow-hidden rounded-md border-2', shownDay === day ? 'border-primary' : 'border-border')}
                                >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={img.image_url} alt="" className="aspect-[9/16] w-full object-cover object-top" />
                                    {loadingHere ? <span className="absolute inset-0 flex items-center justify-center bg-background/70"><Loader2 className="h-4 w-4 animate-spin text-primary" /></span> : null}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    disabled={!canAdd || uploading}
                                    onClick={() => pickDayFile(day)}
                                    title={canAdd ? `Upload Day ${day}` : `Upload Day ${nextDay} first`}
                                    className={cn(
                                        'flex aspect-[9/16] w-full items-center justify-center rounded-md border-2 border-dashed disabled:cursor-not-allowed disabled:opacity-40',
                                        canAdd && errors.day_images ? 'border-destructive' : canAdd ? 'border-primary/60 text-primary hover:bg-primary/5' : 'border-border text-muted-foreground',
                                    )}
                                >
                                    {loadingHere ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                                </button>
                            )}
                            <span className={cn('text-[11px] font-semibold', img ? 'text-foreground' : 'text-muted-foreground')}>Day {day}</span>
                            {img ? (
                                <div className="flex gap-1">
                                    <button type="button" disabled={uploading} onClick={() => pickDayFile(day)} aria-label={`Replace Day ${day}`} title={`Replace Day ${day}`} className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                                        <RefreshCw className="h-3.5 w-3.5" />
                                    </button>
                                    {isLast ? (
                                        <button type="button" disabled={uploading} onClick={removeLastDay} aria-label={`Remove Day ${day}`} title={`Remove Day ${day}`} className="rounded p-0.5 text-destructive hover:bg-destructive/10">
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">PNG, JPG or WebP | 1080 × 1920 (9:16) | Max 5 MB each</p>
            <p className="text-center text-xs font-medium text-muted-foreground">{form.day_images.length} of {MAX_THEME_DAYS} days uploaded</p>
        </>
    );

    const dropZone = (
        <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
            className={cn(
                'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center',
                dragging ? 'border-primary bg-primary/5' : 'border-primary/40',
            )}
        >
            {uploading ? <Loader2 className="h-9 w-9 animate-spin text-primary" /> : <UploadCloud className="h-9 w-9 text-primary" />}
            <p className="text-sm font-medium">Drag & drop a new screenshot here</p>
            <p className="text-xs text-muted-foreground">or</p>
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileInput.current?.click()}>
                <Upload className="mr-2 h-4 w-4" />
                Choose File
            </Button>
            <p className="text-xs text-muted-foreground">PNG, JPG or WebP | Recommended: 1080 × 1920 (9:16)</p>
            <p className="text-xs text-muted-foreground">Max file size: 5 MB</p>
        </div>
    );

    return (
        <>
            <PageLoader open={busy} />
            <PageHeader
                icon={isEdit ? <Pencil className="h-5 w-5" /> : undefined}
                title={isEdit ? 'Edit Home Screen Theme' : 'Create Home Screen Theme'}
                description={
                    isEdit
                        ? 'Update the theme details, category mapping and screenshot for the mobile app home screen.'
                        : 'Add a new mobile app home screen theme by mapping a Theme ID, event category and uploading the theme screenshot.'
                }
            />
            {hiddenInput}
            {hiddenDayInput}

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <Card className="min-w-0 space-y-5 p-4">
                    <SectionTitle icon={isEdit ? FileText : Layers}>Theme Information</SectionTitle>

                    <div className="grid grid-cols-1 gap-4 px-1 sm:grid-cols-2">
                        <div className="min-w-0">
                            <FieldLabel htmlFor="theme-code" required hint="The Theme ID registered in the mobile app. It cannot be changed after the theme is created.">Theme ID</FieldLabel>
                            <Input
                                id="theme-code"
                                value={themeCode}
                                disabled={isEdit}
                                maxLength={10}
                                onChange={(e) => { setCodeTouched(true); setField('theme_code', e.target.value.toUpperCase()); }}
                                placeholder="THM-001"
                                className={cn('font-medium', errors.theme_code && 'border-destructive')}
                            />
                            {!isEdit ? <p className="mt-1 text-xs text-muted-foreground">Must match the Theme ID registered in the Flutter app.</p> : null}
                        </div>
                        <div className="min-w-0">
                            <FieldLabel htmlFor="theme-name" required>Theme Name</FieldLabel>
                            <Input
                                id="theme-name"
                                value={form.name}
                                maxLength={150}
                                onChange={(e) => setField('name', e.target.value)}
                                placeholder="e.g. Royal Wedding Elegant"
                                className={errors.name ? 'border-destructive' : ''}
                            />
                        </div>
                        <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                            <FieldLabel required>Event Category</FieldLabel>
                            <Select value={form.event_category_id} onValueChange={(v) => setField('event_category_id', v)}>
                                <SelectTrigger className={errors.event_category_id ? 'border-destructive' : ''}>
                                    <SelectValue placeholder="Select event category" />
                                </SelectTrigger>
                                <SelectContent>
                                    {(eventCategories?.data ?? []).map((c) => (
                                        <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <FieldLabel htmlFor="theme-desc">Description {isEdit ? null : <span className="font-normal text-muted-foreground">(Optional)</span>}</FieldLabel>
                            <Textarea
                                id="theme-desc"
                                rows={3}
                                value={form.description}
                                maxLength={DESC_MAX}
                                onChange={(e) => setField('description', e.target.value)}
                                placeholder="A short description organizers see when choosing a theme..."
                                className="resize-none"
                            />
                            <p className="mt-1 text-right text-xs text-muted-foreground">{form.description.length} / {DESC_MAX}</p>
                        </div>
                        <div className="min-w-0 sm:col-span-2">
                            <FieldLabel required hint="Single Day: one home screen for the whole event. Multi Day: a different home screen for each event day (up to 7 days).">Theme Type</FieldLabel>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Theme Type">
                                {([
                                    ['single', 'Single Day', 'One home screen for the entire event.', Smartphone],
                                    ['multi', 'Multi Day', `A separate home screen for each event day (up to ${MAX_THEME_DAYS} days).`, Layers],
                                ] as const).map(([v, label, hint, Icon]) => {
                                    const on = form.screen_type === v;
                                    return (
                                        <button
                                            key={v}
                                            type="button"
                                            role="radio"
                                            aria-checked={on}
                                            disabled={typeLocked && !on}
                                            onClick={() => { setField('screen_type', v); setErrors((prev) => ({ ...prev, image_url: false, day_images: false })); }}
                                            className={cn(
                                                'flex items-start gap-3 rounded-lg border p-3 text-left disabled:cursor-not-allowed disabled:opacity-50',
                                                on ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50',
                                            )}
                                        >
                                            <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-primary' : 'border-muted-foreground/50')}>
                                                {on ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                                            </span>
                                            <span className="min-w-0">
                                                <span className={cn('flex items-center gap-1.5 text-sm font-semibold', on && 'text-primary')}><Icon className="h-4 w-4" />{label}</span>
                                                <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            {typeLocked ? (
                                <p className="mt-1.5 text-xs text-muted-foreground">The theme type cannot be changed while events use this theme.</p>
                            ) : null}
                        </div>
                    </div>

                    {isEdit && !isMulti ? (
                        <>
                            <SectionTitle icon={ImageIcon}>Theme Screenshot</SectionTitle>
                            <div className="grid grid-cols-1 gap-4 px-1 md:grid-cols-[180px_minmax(0,1fr)]">
                                <div className="flex flex-col items-center gap-2">
                                    <p className="text-sm font-semibold">Current Screenshot</p>
                                    <ThemePhone src={initial?.image_url} size={130} />
                                </div>
                                <div className="min-w-0 space-y-3">
                                    <p className="text-sm font-semibold">Replace Screenshot <span className="font-normal text-muted-foreground">(Optional)</span></p>
                                    {dropZone}
                                    {localUrl ? fileRow : null}
                                </div>
                            </div>
                        </>
                    ) : null}

                    <SectionTitle icon={Settings}>Theme Display & Settings</SectionTitle>
                    <div className="grid grid-cols-1 gap-4 px-1 sm:grid-cols-2">
                        <div className="min-w-0">
                            <FieldLabel htmlFor="theme-order" required>Display Order</FieldLabel>
                            <Input
                                id="theme-order"
                                type="number"
                                min={0}
                                value={form.sort_order}
                                onChange={(e) => setField('sort_order', e.target.value)}
                                className={errors.sort_order ? 'border-destructive' : ''}
                            />
                        </div>
                        <div className="min-w-0">
                            <FieldLabel required>Theme Status</FieldLabel>
                            <div className="flex gap-3" role="radiogroup" aria-label="Theme Status">
                                {([[1, 'Active'], [0, 'Inactive']] as const).map(([v, label]) => (
                                    <button
                                        key={label}
                                        type="button"
                                        role="radio"
                                        aria-checked={form.is_active === v}
                                        // A default theme must stay active — untick default first.
                                        disabled={v === 0 && form.is_default}
                                        title={v === 0 && form.is_default ? 'A default theme cannot be inactive' : undefined}
                                        onClick={() => setField('is_active', v)}
                                        className={cn(
                                            'flex h-10 flex-1 items-center gap-2.5 rounded-md border px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50',
                                            form.is_active === v ? 'border-primary bg-primary/10 text-primary' : 'border-border',
                                        )}
                                    >
                                        <span className={cn('flex h-4 w-4 items-center justify-center rounded-full border-2', form.is_active === v ? 'border-primary' : 'border-muted-foreground/50')}>
                                            {form.is_active === v ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                                        </span>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <label className="flex items-start gap-2.5 sm:col-span-2">
                            <Checkbox
                                checked={form.is_default}
                                // The current default stays default until another theme is set as default.
                                disabled={wasDefault}
                                onCheckedChange={(v) => {
                                    setField('is_default', v === true);
                                    // The default theme is always active.
                                    if (v === true) setField('is_active', 1);
                                }}
                                className="mt-0.5"
                            />
                            <span className="text-sm">
                                Set as Default Theme for this Event Category
                                <span className="block text-xs text-muted-foreground">
                                    {wasDefault
                                        ? 'This is the default theme for its category, so it stays active and cannot be deleted. To change it, open another theme and use Set as Default.'
                                        : 'New events of this category get this theme when the organizer picks none. Only one default per category, and it is always active.'}
                                </span>
                            </span>
                        </label>
                        <label className="flex items-start gap-2.5 sm:col-span-2">
                            <Checkbox checked={form.show_to_organizer} onCheckedChange={(v) => setField('show_to_organizer', v === true)} className="mt-0.5" />
                            <span className="text-sm">
                                Show in Organizer Theme Selection
                                <span className="block text-xs text-muted-foreground">If disabled, this theme will be hidden from the Organizer portal.</span>
                            </span>
                        </label>
                    </div>
                </Card>

                <Card className="min-w-0 self-start p-4 xl:sticky xl:top-4">
                    {isMulti ? dayPanel : isEdit ? (
                        <>
                            <SectionTitle icon={Eye}>Theme Preview</SectionTitle>
                            <div className="mt-5 flex justify-center pb-2">
                                <ThemePhone src={previewSrc} size={240} />
                            </div>
                        </>
                    ) : (
                        <>
                            <SectionTitle icon={Smartphone}>Theme Screenshot <span className="text-destructive">*</span></SectionTitle>
                            <div className="mt-5 flex justify-center">
                                {previewSrc ? (
                                    <ThemePhone src={previewSrc} size={230} />
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => fileInput.current?.click()}
                                        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                                        onDragLeave={() => setDragging(false)}
                                        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
                                        className={cn(
                                            'flex aspect-[9/19] w-[230px] flex-col items-center justify-center gap-2 rounded-[32px] border-2 border-dashed text-center',
                                            dragging ? 'border-primary bg-primary/5' : errors.image_url ? 'border-destructive' : 'border-border',
                                        )}
                                    >
                                        {uploading ? <Loader2 className="h-8 w-8 animate-spin text-primary" /> : <UploadCloud className="h-8 w-8 text-primary" />}
                                        <span className="px-4 text-sm text-muted-foreground">Drag & drop the theme screenshot here</span>
                                    </button>
                                )}
                            </div>
                            <Button type="button" variant="outline" className="mt-4 w-full" disabled={uploading} onClick={() => fileInput.current?.click()}>
                                {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                                {form.image_url ? 'Change Screenshot' : 'Upload Screenshot'}
                            </Button>
                            <p className="mt-2 text-center text-xs text-muted-foreground">PNG, JPG or WebP | Recommended: 1080 × 1920 (9:16)</p>
                            <p className="text-center text-xs text-muted-foreground">Maximum size: 5 MB</p>
                            <div className="mt-3">{fileRow}</div>
                        </>
                    )}
                </Card>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <Button type="button" variant="outline" onClick={backToList}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Themes List
                </Button>
                <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={backToList}>Cancel</Button>
                    <Button type="button" onClick={save} disabled={busy || uploading}>
                        <Save className="mr-2 h-4 w-4" />
                        {isEdit ? 'Update Theme' : 'Save Theme'}
                    </Button>
                </div>
            </div>
        </>
    );
}
