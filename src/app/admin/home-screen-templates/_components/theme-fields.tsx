'use client';

/** The fields Create Theme and the Content tab of Edit Theme both have. */

import { Info, Layers, Smartphone } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { MAX_THEME_DAYS, type ThemeScreenType } from '@/hooks/use-home-screen-templates';

export const DESC_MAX = 250;
export const isDisplayOrder = (value: string) => /^\d{1,6}$/.test(value.trim());

/** Label and section heading of the theme forms. */
export function FieldLabel({ children, htmlFor, required, hint }: { children: React.ReactNode; htmlFor?: string; required?: boolean; hint?: string }) {
    return (
        <Label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
            {children}
            {required ? <span className="text-destructive">*</span> : null}
            {hint ? <span title={hint} className="text-muted-foreground"><Info className="h-3.5 w-3.5" /></span> : null}
        </Label>
    );
}

export function SectionTitle({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
    return (
        <h2 className="flex items-center gap-2.5 rounded-lg bg-primary/5 px-4 py-2.5 text-base font-bold text-primary">
            <Icon className="h-5 w-5" />
            {children}
        </h2>
    );
}

export function DescriptionField({ value, optional, disabled, onChange }: { value: string; optional?: boolean; disabled?: boolean; onChange: (value: string) => void }) {
    return (
        <div className="min-w-0 sm:col-span-2">
            <FieldLabel htmlFor="theme-desc">Description {optional ? <span className="font-normal text-muted-foreground">(Optional)</span> : null}</FieldLabel>
            <Textarea
                id="theme-desc"
                rows={3}
                value={value}
                maxLength={DESC_MAX}
                disabled={disabled}
                onChange={(e) => onChange(e.target.value)}
                placeholder="A short description organizers see when choosing a theme..."
                className="resize-none"
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">{value.length} / {DESC_MAX}</p>
        </div>
    );
}

export function ThemeTypeField({ value, locked, note, multiNote, onChange }: {
    value: ThemeScreenType;
    /** The other type cannot be chosen. */
    locked?: boolean;
    note?: string;
    multiNote?: string;
    onChange?: (value: ThemeScreenType) => void;
}) {
    return (
        <div className="min-w-0 sm:col-span-2">
            <FieldLabel required hint="Single Day: one home screen for the whole event. Multi Day: a different home screen for each event day (up to 7 days).">Theme Type</FieldLabel>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Theme Type">
                {([
                    ['single', 'Single Day', 'One home screen for the entire event.', Smartphone],
                    ['multi', 'Multi Day', `A separate home screen for each event day (up to ${MAX_THEME_DAYS} days).`, Layers],
                ] as const).map(([v, label, hint, Icon]) => {
                    const on = value === v;
                    return (
                        <button
                            key={v}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            disabled={locked && !on}
                            onClick={() => onChange?.(v)}
                            className={cn(
                                'flex items-start gap-3 rounded-lg border p-3 text-left disabled:cursor-not-allowed disabled:opacity-50',
                                on ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50',
                            )}
                        >
                            <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-primary' : 'border-muted-foreground/50')}>
                                {on ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                            </span>
                            <span className="min-w-0">
                                <span className={cn('flex flex-wrap items-center gap-1.5 text-sm font-semibold', on && 'text-primary')}>
                                    <Icon className="h-4 w-4" />{label}
                                    {v === 'multi' && multiNote ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">{multiNote}</span> : null}
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
            {note ? <p className="mt-1.5 text-xs text-muted-foreground">{note}</p> : null}
        </div>
    );
}

export function DisplayOrderField({ value, disabled, onChange }: { value: string; disabled?: boolean; onChange: (value: string) => void }) {
    const wrong = !isDisplayOrder(value);
    return (
        <div className="min-w-0">
            <FieldLabel htmlFor="theme-order" required>Display Order</FieldLabel>
            <Input
                id="theme-order"
                type="number"
                min={0}
                value={value}
                disabled={disabled}
                aria-invalid={wrong}
                aria-describedby={wrong ? 'theme-order-error' : undefined}
                onChange={(e) => onChange(e.target.value)}
                className={wrong ? 'border-destructive' : ''}
            />
            {wrong ? <p id="theme-order-error" className="mt-1 text-xs text-destructive">Enter a whole number, 0 or more.</p> : null}
        </div>
    );
}

export function ThemeStatusField({ value, mustBeActive, disabled, onChange }: { value: 1 | 0; mustBeActive?: boolean; disabled?: boolean; onChange: (value: 1 | 0) => void }) {
    return (
        <div className="min-w-0">
            <FieldLabel required>Theme Status</FieldLabel>
            <div className="flex gap-3" role="radiogroup" aria-label="Theme Status">
                {([[1, 'Active'], [0, 'Inactive']] as const).map(([v, label]) => (
                    <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={value === v}
                        // A default theme must stay active — untick default first.
                        disabled={disabled || (v === 0 && mustBeActive)}
                        title={v === 0 && mustBeActive ? 'A default theme cannot be inactive' : undefined}
                        onClick={() => onChange(v)}
                        className={cn(
                            'flex h-10 flex-1 items-center gap-2.5 rounded-md border px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50',
                            value === v ? 'border-primary bg-primary/10 text-primary' : 'border-border',
                        )}
                    >
                        <span className={cn('flex h-4 w-4 items-center justify-center rounded-full border-2', value === v ? 'border-primary' : 'border-muted-foreground/50')}>
                            {value === v ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                        </span>
                        {label}
                    </button>
                ))}
            </div>
        </div>
    );
}
