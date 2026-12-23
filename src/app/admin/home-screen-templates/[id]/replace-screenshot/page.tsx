'use client';

/**
 * Action menu → Replace Theme (design 04), for themes with a look coded in the app. A theme
 * made in App Studio goes to Edit Theme instead. Changes only the preview picture
 * organizers see; the Theme ID — and so the app's design — stays the same.
 */

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    ArrowRight, CalendarDays, Clock, FolderOpen, ImagePlus, Image as ImageIcon, Info, Layers, Loader2, RefreshCw, Trash2, UploadCloud,
} from 'lucide-react';
import { toast } from '@/lib/toast';
import { PageHeader } from '@/components/common/page-header';
import { PageLoader } from '@/components/common/page-loader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { mediaApi } from '@/hooks/use-media';
import { useUpdateHomeScreenTemplate, type HomeScreenTemplate } from '@/hooks/use-home-screen-templates';
import {
    DefaultPill, StatusPill, ThemeCodeChip, ThemePhone, formatDateTime, formatSize, isActiveTheme, isDefaultTheme, themeRoutes, isStudioTheme,
} from '../../_components/theme-ui';
import { BackToThemes, ThemePage } from '../../_components/theme-page';

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export default function ReplaceScreenshotPage() {
    return <ThemePage>{(t) => (isStudioTheme(t) ? <ToContent id={t.id} /> : <Replace theme={t} />)}</ThemePage>;
}

/** A theme made from a JSON has no screenshot: its JSON is replaced in Edit Theme. */
function ToContent({ id }: { id: number }) {
    const router = useRouter();
    useEffect(() => { router.replace(themeRoutes.edit(id)); }, [id, router]);
    return <PageLoader open />;
}

function Replace({ theme: t }: { theme: HomeScreenTemplate }) {
    const router = useRouter();
    const fileInput = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [picked, setPicked] = useState<{ url: string; name: string; size: number; local: string } | null>(null);
    useEffect(() => () => { if (picked?.local) URL.revokeObjectURL(picked.local); }, [picked]);

    const update = useUpdateHomeScreenTemplate(() => router.push(themeRoutes.view(t.id)));

    const handleFile = async (file: File) => {
        if (!ACCEPT.includes(file.type)) { toast.error('Please choose a PNG, JPG or WebP image.'); return; }
        if (file.size > MAX_BYTES) { toast.error('The screenshot must be 5 MB or smaller.'); return; }
        setUploading(true);
        try {
            const result = await mediaApi.upload(file, 'home-screen-themes');
            setPicked({ url: result.url, name: file.name, size: file.size, local: URL.createObjectURL(file) });
        } catch (error: any) {
            toast.error(error?.response?.data?.message || error?.message || 'Upload failed');
        } finally {
            setUploading(false);
            if (fileInput.current) fileInput.current.value = '';
        }
    };

    const replace = () => {
        if (!picked) { toast.error('Please choose the new screenshot first.'); return; }
        update.mutate({ id: t.id, data: { image_url: picked.url, image_name: picked.name, image_size: picked.size } });
    };

    return (
        <>
            <PageLoader open={update.isPending} />
            <PageHeader title="Replace Theme" description="Update the mobile app home screen preview image for the selected theme." />

            <Card className="mb-4 flex flex-wrap items-center gap-x-8 gap-y-4 p-4">
                <div className="flex min-w-0 items-center gap-4">
                    <span className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                        {t.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={t.image_url} alt="" className="h-full w-full object-cover object-top" />
                        ) : null}
                    </span>
                    <div className="min-w-0">
                        <ThemeCodeChip code={t.theme_code} />
                        <p className="mt-1 break-words text-lg font-bold">{t.name}</p>
                        <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Layers className="h-3.5 w-3.5" />{t.eventCategory?.name ?? '—'}</p>
                    </div>
                </div>
                <StatusPill active={isActiveTheme(t)} pending={Number(t.is_active) === 2} />
                {isDefaultTheme(t) ? <DefaultPill /> : null}
                <div className="flex items-center gap-2.5">
                    <CalendarDays className="h-6 w-6 text-primary" />
                    <div><p className="text-xs text-muted-foreground">Assigned Events</p><p className="text-lg font-bold leading-tight">{t.assigned_events ?? 0}</p></div>
                </div>
                <div className="flex items-center gap-2.5">
                    <Clock className="h-6 w-6 text-primary" />
                    <div><p className="text-xs text-muted-foreground">Last Updated</p><p className="text-sm font-semibold">{formatDateTime(t.updated_at)}</p></div>
                </div>
            </Card>

            <div className="relative grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card className="p-4">
                    <p className="flex items-center gap-2 text-base font-bold"><ImageIcon className="h-5 w-5 text-primary" />Current Screenshot</p>
                    <div className="mt-3 flex justify-center rounded-lg bg-muted/40 py-6">
                        <ThemePhone src={t.image_url} size={200} />
                    </div>
                </Card>
                <span className="absolute left-1/2 top-1/2 z-10 hidden h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow lg:flex">
                    <ArrowRight className="h-5 w-5" />
                </span>
                <Card className="p-4">
                    <p className="flex items-center gap-2 text-base font-bold"><UploadCloud className="h-5 w-5 text-primary" />Upload New Screenshot</p>
                    <input ref={fileInput} type="file" accept={ACCEPT.join(',')} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
                    {picked ? (
                        <div className="mt-3 flex flex-col items-center gap-3 rounded-lg bg-muted/40 py-6">
                            <ThemePhone src={picked.local} size={200} />
                            <div className="flex w-full max-w-sm items-center gap-3 rounded-lg border border-border bg-card p-2.5">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium">{picked.name}</p>
                                    <p className="text-xs text-muted-foreground">{formatSize(picked.size)}</p>
                                </div>
                                <button type="button" onClick={() => setPicked(null)} aria-label="Remove" className="rounded p-1 text-destructive hover:bg-destructive/10">
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div
                            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
                            className={cn('mt-3 flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center', dragging ? 'border-primary bg-primary/5' : 'border-primary/40')}
                        >
                            {uploading ? <Loader2 className="h-12 w-12 animate-spin text-primary" /> : <ImagePlus className="h-12 w-12 text-primary" />}
                            <p className="text-base font-semibold">Drag & drop the new screenshot here</p>
                            <p className="text-xs text-muted-foreground">or</p>
                            <Button type="button" disabled={uploading} onClick={() => fileInput.current?.click()}>
                                <FolderOpen className="mr-2 h-4 w-4" />
                                Choose File
                            </Button>
                            <p className="mt-1 text-xs text-muted-foreground">Supported formats: PNG, JPG, WebP</p>
                            <p className="text-xs text-muted-foreground">Recommended size: 1080 × 1920 (9:16) | Maximum file size: 5 MB</p>
                        </div>
                    )}
                    <div className="mt-4 rounded-lg bg-primary/5 p-3">
                        <p className="flex items-center gap-2 text-sm font-bold"><Info className="h-4 w-4 text-primary" />Important Notes:</p>
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-9 text-xs text-muted-foreground">
                            <li>This will only update the preview screenshot shown to organizers.</li>
                            <li>The Theme ID ({t.theme_code ?? '—'}) and app home screen design will not change.</li>
                            <li>Existing events assigned to this theme will continue to use the same Theme ID.</li>
                        </ul>
                    </div>
                </Card>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <BackToThemes />
                <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => router.push(themeRoutes.list)}>Cancel</Button>
                    <Button type="button" onClick={replace} disabled={!picked || uploading || update.isPending}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Replace Screenshot
                    </Button>
                </div>
            </div>
        </>
    );
}
