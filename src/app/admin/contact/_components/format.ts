import type { Late } from "@/hooks/use-contacts";

/** Dates of this module: "Jan 29, 2026" and "10:00 AM", always in a named time zone. */

const cache = new Map<string, Intl.DateTimeFormat>();
const format = (iso: string | Date, timeZone: string, options: Intl.DateTimeFormatOptions, locale = "en-US") => {
    const key = `${locale}|${timeZone}|${JSON.stringify(options)}`;
    if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat(locale, { timeZone, ...options }));
    return cache.get(key)!.format(new Date(iso));
};

export const fmtDate = (iso: string, tz: string) => format(iso, tz, { month: "short", day: "numeric", year: "numeric" });
export const fmtTime = (iso: string, tz: string) => format(iso, tz, { hour: "numeric", minute: "2-digit" });
export const fmtDateTime = (iso: string, tz: string) => `${fmtDate(iso, tz)}, ${fmtTime(iso, tz)}`;
/** "2026-01-29", the form's value and the calendar's key. */
export const dayOf = (iso: string | Date, tz: string) => format(iso, tz, { year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA");
/** "10:00" (24 h), the time field's value. */
export const clockOf = (iso: string, tz: string) => format(iso, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, "en-GB");
export const hourOf = (iso: string, tz: string) => Number(clockOf(iso, tz).slice(0, 2));
/** "IST" where the zone has a short name, else "GMT+1". */
export const zoneName = (tz: string) => new Intl.DateTimeFormat("en-IN", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? tz;

/* Calendar days as plain "yyyy-mm-dd" text; UTC only as a neutral calculator. */
const asUtc = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: string, n: number) => new Date(asUtc(day).getTime() + n * 86400000).toISOString().slice(0, 10);
export const weekStart = (day: string) => addDays(day, -asUtc(day).getUTCDay());
export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
export const addMonths = (day: string, n: number) => {
    const [y, m] = day.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
};
export const dayText = (day: string, options: Intl.DateTimeFormatOptions) => format(asUtc(day), "UTC", options);
export const shortDay = (day: string) => dayText(day, { month: "short", day: "numeric", year: "numeric" });

export const lateText = ({ days, minutes }: Late) => {
    if (days >= 1) return `${days} day${days === 1 ? "" : "s"}`;
    if (minutes >= 60) { const h = Math.floor(minutes / 60); return `${h} hour${h === 1 ? "" : "s"}`; }
    return `${Math.max(1, minutes)} min`;
};
export const reminderText = (minutes: number) => {
    if (minutes >= 1440) return `${minutes / 1440} day before`;
    return minutes >= 60 ? `${minutes / 60} hour before` : `${minutes} minutes before`;
};
