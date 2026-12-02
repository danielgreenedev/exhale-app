const mockInsert = jest.fn();
const mockFrom = jest.fn((_table: string) => ({ insert: mockInsert }));
type MockAuthCallback = (event: string, session: { access_token: string } | null) => void;
const mockAuthCallbacks: MockAuthCallback[] = [];
const mockOnAuthStateChange = jest.fn((callback: MockAuthCallback) => {
  mockAuthCallbacks.push(callback);
  return { data: { subscription: { unsubscribe: jest.fn() } } };
});

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    auth: {
      onAuthStateChange: (callback: MockAuthCallback) => mockOnAuthStateChange(callback),
    },
  },
}));

import {
  createSessionId,
  logAppEvent,
  logAppEventOnPageHide,
  watchAppEventAuth,
} from '@/lib/appEvents';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('logAppEvent', () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockInsert.mockReset();
    mockInsert.mockResolvedValue({ error: null });
  });

  it('does not write analytics events before sync is enabled', () => {
    logAppEvent(null, 'timer_selected', { length: 'quick' });

    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('writes an app event for a signed-in user', () => {
    logAppEvent('user-123', 'session_started', {
      length: 'short',
      rhythm: 'gentle',
      duration: 308,
      cycles: 14,
    });

    expect(mockFrom).toHaveBeenCalledWith('app_events');
    expect(mockInsert).toHaveBeenCalledWith({
      user_id: 'user-123',
      event: 'session_started',
      properties: {
        length: 'short',
        rhythm: 'gentle',
        duration: 308,
        cycles: 14,
      },
    });
  });

  it('keeps Supabase failures non-blocking', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockInsert.mockResolvedValue({ error: new Error('rate limited') });

    logAppEvent('user-123', 'session_complete', { length: 'quick' });
    await Promise.resolve();

    expect(consoleError).toHaveBeenCalledWith(
      '[supabase] app_events session_complete insert failed:',
      expect.any(Error)
    );

    consoleError.mockRestore();
  });
});

describe('logAppEventOnPageHide', () => {
  const originalFetch = global.fetch;
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const mockFetch = jest.fn();

  beforeAll(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  afterAll(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
    global.fetch = originalFetch;
  });

  beforeEach(() => {
    mockFrom.mockClear();
    mockInsert.mockReset();
    mockInsert.mockResolvedValue({ error: null });
    mockFetch.mockReset();
    mockFetch.mockResolvedValue({ ok: true });
  });

  it('uses the normal client until an access token is known', () => {
    logAppEventOnPageHide('user-123', 'session_hidden', { elapsed: 40 });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockInsert).toHaveBeenCalledWith({
      user_id: 'user-123',
      event: 'session_hidden',
      properties: { elapsed: 40 },
    });
  });

  it('skips logging without a user', () => {
    logAppEventOnPageHide(null, 'session_hidden', { elapsed: 40 });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('subscribes to auth changes only once', () => {
    watchAppEventAuth();
    watchAppEventAuth();

    expect(mockOnAuthStateChange).toHaveBeenCalledTimes(1);
  });

  it('sends a keepalive request with the current access token', () => {
    mockAuthCallbacks[0]('INITIAL_SESSION', { access_token: 'token-1' });
    mockAuthCallbacks[0]('TOKEN_REFRESHED', { access_token: 'token-2' });

    logAppEventOnPageHide('user-123', 'session_hidden', { elapsed: 40, phase: 'exhale' });

    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://example.supabase.co/rest/v1/app_events');
    expect(init).toMatchObject({
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: 'anon-key',
        Authorization: 'Bearer token-2',
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
    });
    expect(JSON.parse(init.body)).toEqual({
      user_id: 'user-123',
      event: 'session_hidden',
      properties: { elapsed: 40, phase: 'exhale' },
    });
  });

  it('falls back to the normal client when the keepalive request fails', async () => {
    mockFetch.mockRejectedValue(new TypeError('keepalive preflight refused'));

    logAppEventOnPageHide('user-123', 'session_hidden', { elapsed: 40 });
    await flush();

    expect(mockInsert).toHaveBeenCalledTimes(1);
  });

  it('falls back to the normal client when the server rejects the request', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 401 });

    logAppEventOnPageHide('user-123', 'session_hidden', { elapsed: 40 });
    await flush();

    expect(mockInsert).toHaveBeenCalledTimes(1);
  });

  it('stops using the token after sign-out', () => {
    mockAuthCallbacks[0]('SIGNED_OUT', null);

    logAppEventOnPageHide('user-123', 'session_hidden', { elapsed: 40 });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockInsert).toHaveBeenCalledTimes(1);
  });
});

describe('createSessionId', () => {
  it('returns a different id each time', () => {
    const first = createSessionId();
    const second = createSessionId();

    expect(first).toEqual(expect.any(String));
    expect(first.length).toBeGreaterThan(8);
    expect(first).not.toBe(second);
  });

  it('still returns an id when crypto.randomUUID is unavailable', () => {
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });

    try {
      expect(createSessionId()).toMatch(/^[a-z0-9]+-[a-z0-9]+$/);
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: original });
    }
  });
});
