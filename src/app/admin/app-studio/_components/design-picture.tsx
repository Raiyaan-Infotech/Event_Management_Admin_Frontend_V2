'use client';

/**
 * The picture of a published App Studio design (2026-12-23): the phone of Preview Theme, drawn
 * out of sight at its real size and read back as an image file. It is the preview picture of the
 * design's home theme, so organizers see the design they pick. Loaded only when publishing.
 * A Multi Day design is drawn once per day (`screenId`).
 */

import { createRoot } from 'react-dom/client';
import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import { apiClient } from '@/lib/api-client';
import type { AppStudioDesign, StudioCatalog } from '@/hooks/use-app-studio';
import { iconSetApi } from '@/hooks/use-app-studio-library';
import AppStudioJsx from './AppStudio';
import './studio.scoped.css';

const AppStudio = AppStudioJsx as unknown as React.ComponentType<Record<string, unknown>>;

/** 393 x 873 dp drawn twice as large: sharp in every preview, about 150 KB. */
const SCALE = 2;
const TIME_LIMIT = 25_000;
const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

const blobToDataUri = (blob: Blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('A picture of the design could not be read.'));
    reader.readAsDataURL(blob);
});

/**
 * Pixels of another site cannot be read from a page. Our own storage allows no reading either, so
 * the server hands those files over (GET /media/proxy); any other site must allow it itself.
 */
async function readImage(src: string): Promise<string> {
    if (src.startsWith('data:')) return src;
    if (new URL(src, window.location.href).origin !== window.location.origin) {
        try {
            const { data } = await apiClient.get('/media/proxy', { params: { url: src } });
            if (data?.data?.dataUri) return data.data.dataUri as string;
        } catch { /* not one of our files */ }
    }
    try {
        const res = await fetch(src);
        const blob = await res.blob();
        if (res.ok && blob.type.startsWith('image/')) return await blobToDataUri(blob);
    } catch { /* that site does not allow it */ }
    throw new Error('A picture in the design is on a website that does not let us copy it. Upload that picture in App Studio instead of using its link.');
}

async function capture(host: HTMLElement): Promise<Blob> {
    // The icon library arrives after the first drawing.
    while (!host.querySelector('.view-only[data-ready="true"]')) {
        if (!host.isConnected) throw new Error('It took too long.');
        await wait(50);
    }
    const phone = host.querySelector<HTMLElement>('.preview-phone')!;

    await Promise.all([...phone.querySelectorAll('img')].map(async (img) => {
        img.src = await readImage(img.src);
        await img.decode();
    }));
    // Fonts start loading when their words are drawn; words are measured again after that.
    await wait(50);
    await document.fonts.ready;
    await wait(100);

    const fontEmbedCSS = await getFontEmbedCSS(phone);
    // A font that could not be read keeps its address, and would be drawn as another font.
    if (/url\(["']?https?:/.test(fontEmbedCSS)) throw new Error('A font of the design could not be loaded.');

    const canvas = await toCanvas(phone, { pixelRatio: SCALE, fontEmbedCSS });
    const save = (type: string) => new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, type, 0.88); });
    let blob = await save('image/webp');
    // Safari cannot write WebP and answers with a much larger PNG.
    if (blob?.type !== 'image/webp') blob = await save('image/jpeg');
    if (!blob) throw new Error('The browser could not make the picture.');
    return blob;
}

/** `design`: as the server answered the publish, so its draft is what was published. */
export async function designPicture(design: AppStudioDesign, catalog: StudioCatalog, screenId?: string): Promise<File> {
    const host = document.createElement('div');
    host.className = 'ei-app-studio for-picture';
    host.setAttribute('aria-hidden', 'true');
    host.inert = true;
    document.body.append(host);
    const root = createRoot(host);
    try {
        root.render(
            <AppStudio
                viewOnly
                startScreen={screenId}
                initialSchema={design.draft}
                meta={{ id: design.id, name: design.name, version: design.version }}
                catalog={catalog}
                onLoadGlyphs={iconSetApi.glyphs}
            />,
        );
        const blob = await Promise.race([
            capture(host),
            wait(TIME_LIMIT).then(() => { throw new Error('It took too long.'); }),
        ]);
        return new File([blob], `design-${design.id}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, { type: blob.type });
    } finally {
        root.unmount();
        host.remove();
    }
}
