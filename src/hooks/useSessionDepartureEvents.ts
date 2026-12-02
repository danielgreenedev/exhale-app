'use client';

import { useCallback, useEffect, useRef } from 'react';
import {
  AppEventProperties,
  logAppEvent,
  logAppEventOnPageHide,
  watchAppEventAuth,
} from '@/lib/appEvents';

interface SessionDepartureOptions {
  userId: string | null;
  /** True from Beginning in until the session completes. */
  inProgress: boolean;
  /** Current session snapshot, read at the moment of departure. */
  getProperties: () => AppEventProperties;
}

/**
 * Records sessions that end without Exit or completion, which otherwise leave no trace.
 *
 * - `session_hidden`: the page was hidden mid-session (app switch, screen lock, tab close).
 *   Logged once per hide, numbered by `hide_count`. A session whose last event is a hide
 *   was abandoned without coming back.
 * - `session_left`: the app navigated away from the session screen mid-session without
 *   Exit, such as going back after arriving through the in-app Resume link. Begin is a
 *   full page load, so going back from a session started with Begin unloads the page
 *   and is recorded as `session_hidden` instead.
 *
 * Call `markEnded` before leaving through Exit, and `resetDepartures` when a new session
 * starts on the same screen.
 */
export function useSessionDepartureEvents({ userId, inProgress, getProperties }: SessionDepartureOptions) {
  const userIdRef = useRef(userId);
  const inProgressRef = useRef(inProgress);
  const getPropertiesRef = useRef(getProperties);
  const endedRef = useRef(false);
  const hideCountRef = useRef(0);
  const hiddenLoggedRef = useRef(false);
  const pendingLeaveRef = useRef<number | null>(null);

  useEffect(() => {
    userIdRef.current = userId;
    inProgressRef.current = inProgress;
    getPropertiesRef.current = getProperties;
  });

  useEffect(() => {
    watchAppEventAuth();
  }, []);

  useEffect(() => {
    const handleHide = () => {
      if (hiddenLoggedRef.current || endedRef.current || !inProgressRef.current) return;
      hiddenLoggedRef.current = true;
      hideCountRef.current += 1;
      logAppEventOnPageHide(userIdRef.current, 'session_hidden', {
        ...getPropertiesRef.current(),
        hide_count: hideCountRef.current,
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleHide();
      } else {
        hiddenLoggedRef.current = false;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleHide);
    };
  }, []);

  useEffect(() => {
    // Strict Mode unmounts and remounts in development. Defer the leave event a tick and
    // cancel it on remount so only a real unmount is recorded.
    if (pendingLeaveRef.current !== null) {
      window.clearTimeout(pendingLeaveRef.current);
      pendingLeaveRef.current = null;
    }

    return () => {
      if (endedRef.current || !inProgressRef.current) return;
      const leavingUserId = userIdRef.current;
      const properties = getPropertiesRef.current();
      pendingLeaveRef.current = window.setTimeout(() => {
        pendingLeaveRef.current = null;
        endedRef.current = true;
        logAppEvent(leavingUserId, 'session_left', properties);
      }, 0);
    };
  }, []);

  const markEnded = useCallback(() => {
    endedRef.current = true;
  }, []);

  const resetDepartures = useCallback(() => {
    endedRef.current = false;
    hideCountRef.current = 0;
    hiddenLoggedRef.current = false;
  }, []);

  return { markEnded, resetDepartures };
}
