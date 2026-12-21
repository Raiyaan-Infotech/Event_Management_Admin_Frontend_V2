'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { PageLoader } from './page-loader';

interface NavigationLoaderContextType {
    startLoading: () => void;
    stopLoading: () => void;
}

const NavigationLoaderContext = createContext<NavigationLoaderContextType>({
    startLoading: () => {},
    stopLoading: () => {},
});

export const useNavigationLoader = () => useContext(NavigationLoaderContext);

export function NavigationLoaderProvider({ children }: { children: ReactNode }) {
    const [isNavigating, setIsNavigating] = useState(false);
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Whenever pathname or searchParams changes, navigation completed!
    useEffect(() => {
        setIsNavigating(false);
    }, [pathname, searchParams]);

    // Never leave the loader stuck: clear it when the tab is hidden or shown
    // again (a link opened in a new tab, back/forward cache restore) and after
    // a safety timeout if the route never changes (same-URL click, failed nav).
    useEffect(() => {
        if (!isNavigating) return;
        const clear = () => setIsNavigating(false);
        const timer = window.setTimeout(clear, 15000);
        document.addEventListener('visibilitychange', clear);
        window.addEventListener('pageshow', clear);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', clear);
            window.removeEventListener('pageshow', clear);
        };
    }, [isNavigating]);

    const startLoading = useCallback(() => setIsNavigating(true), []);
    const stopLoading = useCallback(() => setIsNavigating(false), []);
    const value = useMemo(() => ({ startLoading, stopLoading }), [startLoading, stopLoading]);

    return (
        <NavigationLoaderContext.Provider value={value}>
            <PageLoader open={isNavigating} text="Loading…" />
            {children}
        </NavigationLoaderContext.Provider>
    );
}
