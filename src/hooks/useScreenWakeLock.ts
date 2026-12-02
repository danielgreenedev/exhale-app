'use client';

import { useEffect, useRef } from 'react';

/**
 * Keeps the screen awake while `active` is true.
 *
 * A guided session needs no touches, so without a wake lock most phones dim and lock
 * 30 to 60 seconds in. Browsers without the Screen Wake Lock API, or that refuse the
 * request (low battery, permissions policy, an in-app browser), keep their normal
 * behavior. Browsers drop the lock whenever the page is hidden, so it is requested
 * again when the page becomes visible.
 *
 * Returns a ref that turns true once a lock has been granted during this page visit,
 * so analytics can tell whether the device honored it.
 */
export function useScreenWakeLock(active: boolean) {
  const grantedRef = useRef(false);

  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;

    let sentinel: WakeLockSentinel | null = null;
    let requesting = false;
    let cancelled = false;

    const request = async () => {
      if (cancelled || requesting || document.visibilityState !== 'visible') return;
      if (sentinel && !sentinel.released) return;

      requesting = true;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
        grantedRef.current = true;
      } catch {
        // Refused in this context. The session works the same without it.
      } finally {
        requesting = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void request();
    };

    void request();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel && !sentinel.released) sentinel.release().catch(() => {});
      sentinel = null;
    };
  }, [active]);

  return grantedRef;
}
