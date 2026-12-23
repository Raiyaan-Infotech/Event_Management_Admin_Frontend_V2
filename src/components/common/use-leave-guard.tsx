'use client';

/**
 * Asks before unsaved changes are lost: on the page's own Back and Cancel (call `leave`), the
 * admin menu's links, the browser's Back button, and closing or reloading the tab.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import {
    AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { onHistoryMove } from '@/lib/history-move';

export function useLeaveGuard({ dirty, message, onSave, saveLabel = 'Save and leave' }: {
    dirty: boolean;
    message: string;
    /** Saves what is unsaved; false = it could not be saved, so the page stays. */
    onSave?: () => Promise<boolean>;
    saveLabel?: string;
}) {
    const router = useRouter();
    const [go, setGo] = useState<(() => void) | null>(null);
    const [saving, setSaving] = useState(false);
    const leaving = useRef(false);

    const leave = useCallback((href: string) => {
        if (dirty) setGo(() => () => router.push(href)); else router.push(href);
    }, [dirty, router]);

    useEffect(() => {
        if (!dirty) return;
        const onUnload = (e: BeforeUnloadEvent) => {
            if (leaving.current) return;
            e.preventDefault();
            e.returnValue = '';
        };
        // Links do not reload the page, so the browser does not ask.
        const onClick = (e: MouseEvent) => {
            const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
            if (leaving.current || !a || a.target === '_blank' || a.hasAttribute('download') || e.button || e.ctrlKey || e.metaKey || e.shiftKey || a.origin !== window.location.origin) return;
            e.preventDefault();
            e.stopPropagation();
            leave(a.pathname + a.search + a.hash);
        };
        // The browser's Back or Forward to another page: the address has changed already, so this
        // page's entry is put back before the router sees it.
        const path = window.location.pathname;
        const here = { url: window.location.href, state: window.history.state as unknown };
        const onPop = (e: PopStateEvent) => {
            if (window.location.pathname === path) {
                here.url = window.location.href;
                here.state = window.history.state;
                return;
            }
            if (leaving.current) return;
            e.stopImmediatePropagation();
            window.history.pushState(here.state, '', here.url);
            setGo(() => () => window.history.back());
        };
        window.addEventListener('beforeunload', onUnload);
        document.addEventListener('click', onClick, true);
        const stopListening = onHistoryMove(onPop);
        return () => {
            window.removeEventListener('beforeunload', onUnload);
            document.removeEventListener('click', onClick, true);
            stopListening();
        };
    }, [dirty, leave]);

    const exit = () => {
        leaving.current = true;
        setGo(null);
        go?.();
    };
    const saveAndExit = async () => {
        setSaving(true);
        const done = await onSave!();
        setSaving(false);
        if (done) exit(); else setGo(null);
    };

    const popup = (
        <AlertDialog open={!!go} onOpenChange={(open) => { if (!open && !saving) setGo(null); }}>
            <AlertDialogContent className="max-w-[460px] gap-0 rounded-xl p-5">
                <AlertDialogTitle className="text-[16px] font-bold leading-tight text-foreground">Leave without saving?</AlertDialogTitle>
                <AlertDialogDescription className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{message}</AlertDialogDescription>
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                    <AlertDialogCancel disabled={saving}>Stay</AlertDialogCancel>
                    <Button type="button" variant={onSave ? 'outline' : 'destructive'} disabled={saving} onClick={exit}>Leave without saving</Button>
                    {onSave ? (
                        <Button type="button" disabled={saving} onClick={() => void saveAndExit()}>
                            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            {saveLabel}
                        </Button>
                    ) : null}
                </div>
            </AlertDialogContent>
        </AlertDialog>
    );
    return { leave, popup };
}
