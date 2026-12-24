'use client';

import { FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { contactError, contactWrites, useAlertEmail, useContactWrite } from '@/hooks/use-contacts';
import { usePermissionCheck } from '@/hooks/use-permission';

/**
 * Who gets an email for each new contact form message. Saved on its own, not with the page:
 * the page's settings are public, this address is not, and it needs the Contact Messages
 * permission. Empty = no email; the bell always shows new messages.
 */
export function AlertEmailCard() {
    const { hasPermission } = usePermissionCheck();
    const canView = hasPermission('contact.view');
    const canEdit = hasPermission('contact.edit');
    const { data, isError, error, refetch } = useAlertEmail(canView);
    const write = useContactWrite();
    const [typed, setTyped] = useState<string | null>(null);
    if (!canView) return null;

    const saved = data?.email ?? '';
    const value = typed ?? saved;
    const problem = write.isError ? contactError(write.error) : '';
    const save = (e: FormEvent) => {
        e.preventDefault();
        write.mutate(contactWrites.alertEmail(value.trim()), { onSuccess: () => setTyped(null) });
    };

    return (
        <Card className="shadow-xs">
            <CardHeader className="pb-3">
                <CardTitle className="text-sm font-bold">New message alerts</CardTitle>
                <CardDescription className="text-xs">
                    Send an email to your team for each new contact form message. This address is not shown on the website.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {isError ? (
                    <div role="alert" className="flex flex-wrap items-center gap-3 text-xs text-destructive">
                        {contactError(error)}
                        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>Try again</Button>
                    </div>
                ) : (
                    <form noValidate onSubmit={save} className="space-y-1.5">
                        <label htmlFor="alert-email" className="text-xs font-semibold text-muted-foreground">Alert email</label>
                        <div className="flex flex-wrap gap-2">
                            <Input
                                id="alert-email" type="email" autoComplete="off" maxLength={190} className="min-w-0 flex-1 basis-56"
                                placeholder={data ? 'No email is sent' : 'Loading…'} value={value} disabled={!data || !canEdit}
                                aria-describedby="alert-email-help" aria-invalid={Boolean(problem)}
                                onChange={(e) => { setTyped(e.target.value); if (write.isError) write.reset(); }}
                            />
                            {canEdit ? <Button type="submit" disabled={!data || value.trim() === saved} isLoading={write.isPending}>Save alert email</Button> : null}
                        </div>
                        {problem ? <p role="alert" className="text-xs font-medium text-destructive">{problem}</p> : null}
                        <p id="alert-email-help" className="text-xs text-muted-foreground">
                            Leave it empty to send no emails; new messages still show in the bell. Use a mailbox that already receives email: the messages contain customer details.
                        </p>
                    </form>
                )}
            </CardContent>
        </Card>
    );
}
