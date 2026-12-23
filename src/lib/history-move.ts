"use client";

/**
 * Lets a page stop the browser's Back / Forward (see use-leave-guard). The browser calls popstate
 * listeners in the order they were added, so this one is added before the router's: the query
 * provider of the root layout imports it.
 */
let listener: ((e: PopStateEvent) => void) | null = null;

if (typeof window !== "undefined") window.addEventListener("popstate", (e) => listener?.(e));

export const onHistoryMove = (next: (e: PopStateEvent) => void) => {
    listener = next;
    return () => { if (listener === next) listener = null; };
};
