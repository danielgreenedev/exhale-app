import { supabase } from '@/lib/supabase';

export type AppEventName =
  | 'timer_selected'
  | 'session_started'
  | 'session_exited'
  | 'session_complete'
  | 'session_hidden'
  | 'session_left';

export type AppEventProperties = Record<string, string | number | boolean | null>;

export function logAppEvent(
  userId: string | null | undefined,
  event: AppEventName,
  properties: AppEventProperties = {}
) {
  if (!userId) return;

  supabase.from('app_events').insert({
    user_id: userId,
    event,
    properties,
  }).then(({ error }) => {
    if (error) console.error(`[supabase] app_events ${event} insert failed:`, error);
  });
}

/** One id per visit to the session screen, so events can be grouped into sessions. */
export function createSessionId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through to the non-crypto id
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// The page-hide sender needs the access token synchronously. supabase.auth.getSession()
// is async and may not settle once the page is being torn down, so keep a copy that the
// auth client updates on sign-in, sign-out, and token refresh.
let pageHideAccessToken: string | null = null;
let watchingAuthForPageHide = false;

export function watchAppEventAuth() {
  if (watchingAuthForPageHide) return;
  watchingAuthForPageHide = true;
  supabase.auth.onAuthStateChange((_event, session) => {
    pageHideAccessToken = session?.access_token ?? null;
  });
}

/**
 * Like logAppEvent, but sent with `keepalive` so the request can outlive the page when
 * a tab closes or the browser freezes it. Use only from visibilitychange/pagehide.
 * Best effort: if the keepalive request fails (some browsers refuse keepalive requests
 * that need a CORS preflight), fall back to the normal client, which still succeeds
 * whenever the page stays alive, as it does after an app switch or screen lock.
 */
export function logAppEventOnPageHide(
  userId: string | null | undefined,
  event: AppEventName,
  properties: AppEventProperties = {}
) {
  if (!userId) return;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = pageHideAccessToken;

  if (!url || !anonKey || !token || typeof fetch !== 'function') {
    logAppEvent(userId, event, properties);
    return;
  }

  const fallback = () => logAppEvent(userId, event, properties);

  try {
    fetch(`${url}/rest/v1/app_events`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ user_id: userId, event, properties }),
    }).then((response) => {
      if (!response.ok) fallback();
    }).catch(fallback);
  } catch {
    fallback();
  }
}
