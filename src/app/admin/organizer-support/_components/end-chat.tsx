"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { contactError } from "@/hooks/use-contacts";
import { useEndSupportChat } from "@/hooks/use-organizer-support";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** The button at the top right of a conversation, with its question. */
export function EndChat({ clientId, name }: { clientId: number; name: string }) {
    const [open, setOpen] = useState(false);
    const end = useEndSupportChat(clientId);
    return (
        <>
            <Button variant="outline" size="sm" className="shrink-0 max-sm:h-11" onClick={() => { end.reset(); setOpen(true); }}><CheckCircle2 /> End chat</Button>
            <Dialog open={open} onOpenChange={(o) => { if (!end.isPending) setOpen(o); }}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>End this chat?</DialogTitle>
                        <DialogDescription>The request of {name} will be marked as resolved, and they are asked for feedback. All messages stay.</DialogDescription>
                    </DialogHeader>
                    {end.error ? <p role="alert" className="flex items-center gap-2 text-[13px] text-foreground"><AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden /> {contactError(end.error)}</p> : null}
                    <DialogFooter>
                        <Button variant="outline" disabled={end.isPending} onClick={() => setOpen(false)}>Cancel</Button>
                        <Button isLoading={end.isPending} onClick={() => end.mutate(undefined, { onSuccess: () => setOpen(false) })}>End chat</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
