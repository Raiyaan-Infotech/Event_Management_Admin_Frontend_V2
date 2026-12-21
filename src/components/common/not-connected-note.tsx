import { Info } from 'lucide-react';

/**
 * Shown on screens whose Save is not linked to the server yet. These screens used to
 * show a "saved successfully" message while nothing was stored; until the owner decides
 * whether to build their API, the Save is hidden and this note says so plainly.
 */
export function NotConnectedNote({
    what = 'Changes on this page',
    detail,
}: {
    what?: string;
    /** Replaces the default "not saved to the server…" sentence. */
    detail?: string;
}) {
    return (
        <div
            role="note"
            className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <p>
                <span className="font-semibold">Not connected yet.</span>{' '}
                {detail ?? `${what} are not saved to the server, so they are lost when you leave or reload this page.`}
            </p>
        </div>
    );
}
