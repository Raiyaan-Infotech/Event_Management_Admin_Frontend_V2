import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Same-origin image fetch for the cropper and media library (S3 images are not
 * CORS-readable from the browser).
 *
 * Locked down because an open version of this route let anyone fetch any URL
 * through admin.eventinvit.in and have it served from this origin, so a link
 * could run a stranger's page inside the admin domain. Now:
 *   - only a signed-in admin (access_token cookie) may use it;
 *   - only http(s) URLs on the media hosts below; redirects are refused;
 *   - only image responses (no SVG) are passed back, with nosniff and a
 *     sandbox CSP so nothing served here can run script.
 * Extra hosts (e.g. a custom CDN domain): PROXY_IMAGE_ALLOWED_HOSTS, comma separated.
 */
const ALLOWED_HOST_SUFFIXES = [
    '.amazonaws.com',
    '.cloudfront.net',
    'eventinvit.in',
    ...(process.env.PROXY_IMAGE_ALLOWED_HOSTS || '')
        .split(',')
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean),
];
const DEV_HOSTS = new Set(['localhost', '127.0.0.1']);
const MAX_BYTES = 15 * 1024 * 1024;

function isAllowedHost(hostname: string): boolean {
    const host = hostname.toLowerCase();
    if (process.env.NODE_ENV !== 'production' && DEV_HOSTS.has(host)) return true;
    return ALLOWED_HOST_SUFFIXES.some((suffix) => {
        const bare = suffix.replace(/^\./, '');
        return host === bare || host.endsWith(`.${bare}`);
    });
}

/** Image type from the file's first bytes, for uploads stored without a content type. */
function sniffImageType(buf: ArrayBuffer): string | null {
    const b = new Uint8Array(buf.slice(0, 12));
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
    return null;
}

const SAFE_HEADERS = {
    'Cache-Control': 'no-store, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
};

export async function GET(request: NextRequest) {
    if (!request.cookies.get('access_token') && !request.cookies.get('refresh_token')) {
        return new NextResponse('Unauthorized', { status: 401, headers: SAFE_HEADERS });
    }

    const url = request.nextUrl.searchParams.get('url');
    if (!url) {
        return new NextResponse('Missing url parameter', { status: 400, headers: SAFE_HEADERS });
    }

    let targetUrl: URL;
    try {
        targetUrl = new URL(url);
    } catch {
        return new NextResponse('Invalid url', { status: 400, headers: SAFE_HEADERS });
    }
    if (!['http:', 'https:'].includes(targetUrl.protocol) || !isAllowedHost(targetUrl.hostname)) {
        return new NextResponse('Host not allowed', { status: 400, headers: SAFE_HEADERS });
    }

    // A link with the media row's version (`upd` = updated_at, added by the media
    // library) changes whenever the image does, so the BROWSER may keep it for an
    // hour: every thumbnail on every visit was a function call + S3 download
    // (Vercel review 2026-12-19). Links without it (the cropper) stay no-store.
    const versioned = targetUrl.searchParams.has('upd');

    try {
        // Version stamp so each refresh is a unique URL and never a stale cached copy.
        targetUrl.searchParams.set('_v', Date.now().toString());

        const response = await fetch(targetUrl.toString(), {
            cache: 'no-store',
            redirect: 'error',
            headers: {
                'Pragma': 'no-cache',
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Expires': '0',
            },
        });

        if (!response.ok) {
            return new NextResponse('Upstream error', { status: 502, headers: SAFE_HEADERS });
        }

        const arrayBuffer = await response.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_BYTES) {
            return new NextResponse('Image too large', { status: 413, headers: SAFE_HEADERS });
        }

        // The bytes decide, not the upstream header: only PNG / JPEG / GIF / WebP
        // pass, so HTML or SVG can never be served from this origin.
        const contentType = sniffImageType(arrayBuffer);
        if (!contentType) {
            return new NextResponse('Not an image', { status: 415, headers: SAFE_HEADERS });
        }

        return new NextResponse(arrayBuffer, {
            headers: {
                ...SAFE_HEADERS,
                ...(versioned ? { 'Cache-Control': 'private, max-age=3600' } : {}),
                'Content-Type': contentType,
            },
        });
    } catch (error) {
        console.error('[PROXY_ERROR]', error);
        return new NextResponse('Proxy error', { status: 502, headers: SAFE_HEADERS });
    }
}
