import { renderHook, act } from '@testing-library/react';

const mockLogAppEvent = jest.fn();
const mockLogAppEventOnPageHide = jest.fn();
const mockWatchAppEventAuth = jest.fn();

jest.mock('@/lib/appEvents', () => ({
  logAppEvent: (...args: unknown[]) => mockLogAppEvent(...args),
  logAppEventOnPageHide: (...args: unknown[]) => mockLogAppEventOnPageHide(...args),
  watchAppEventAuth: () => mockWatchAppEventAuth(),
}));

import { useSessionDepartureEvents } from '@/hooks/useSessionDepartureEvents';
import type { AppEventProperties } from '@/lib/appEvents';

interface HookProps {
  userId: string | null;
  inProgress: boolean;
  properties: AppEventProperties;
}

let visibility: DocumentVisibilityState = 'visible';

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  document.dispatchEvent(new Event('visibilitychange'));
}

const waitTick = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

function renderDepartures(initialProps: Partial<HookProps> = {}, reactStrictMode = false) {
  return renderHook(
    ({ userId, inProgress, properties }: HookProps) => useSessionDepartureEvents({
      userId,
      inProgress,
      getProperties: () => properties,
    }),
    {
      initialProps: {
        userId: 'user-1',
        inProgress: true,
        properties: { session_id: 's-1', elapsed: 12, phase: 'inhale', state: 'running' },
        ...initialProps,
      },
      reactStrictMode,
    }
  );
}

beforeAll(() => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  });
});

beforeEach(() => {
  visibility = 'visible';
  mockLogAppEvent.mockReset();
  mockLogAppEventOnPageHide.mockReset();
  mockWatchAppEventAuth.mockReset();
});

describe('useSessionDepartureEvents', () => {
  it('starts watching auth so page-hide events can be sent synchronously', () => {
    renderDepartures();

    expect(mockWatchAppEventAuth).toHaveBeenCalled();
  });

  it('logs session_hidden when the page is hidden mid-session', () => {
    renderDepartures();

    act(() => setVisibility('hidden'));

    expect(mockLogAppEventOnPageHide).toHaveBeenCalledWith('user-1', 'session_hidden', {
      session_id: 's-1',
      elapsed: 12,
      phase: 'inhale',
      state: 'running',
      hide_count: 1,
    });
  });

  it('logs one event per hide and numbers repeat hides', () => {
    renderDepartures();

    act(() => setVisibility('hidden'));
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(mockLogAppEventOnPageHide).toHaveBeenCalledTimes(1);

    act(() => setVisibility('visible'));
    act(() => setVisibility('hidden'));

    expect(mockLogAppEventOnPageHide).toHaveBeenCalledTimes(2);
    expect(mockLogAppEventOnPageHide.mock.calls[1][2]).toMatchObject({ hide_count: 2 });
  });

  it('logs on pagehide for browsers that skip visibilitychange', () => {
    renderDepartures();

    act(() => { window.dispatchEvent(new Event('pagehide')); });

    expect(mockLogAppEventOnPageHide).toHaveBeenCalledTimes(1);
  });

  it('reads the latest session snapshot at the moment of hiding', () => {
    const { rerender } = renderDepartures();
    rerender({
      userId: 'user-1',
      inProgress: true,
      properties: { session_id: 's-1', elapsed: 37, phase: 'exhale', state: 'running' },
    });

    act(() => setVisibility('hidden'));

    expect(mockLogAppEventOnPageHide.mock.calls[0][2]).toMatchObject({ elapsed: 37, phase: 'exhale' });
  });

  it('ignores hides when no session is in progress', () => {
    renderDepartures({ inProgress: false });

    act(() => setVisibility('hidden'));

    expect(mockLogAppEventOnPageHide).not.toHaveBeenCalled();
  });

  it('ignores hides after the session was ended through Exit', () => {
    const { result } = renderDepartures();

    act(() => result.current.markEnded());
    act(() => setVisibility('hidden'));

    expect(mockLogAppEventOnPageHide).not.toHaveBeenCalled();
  });

  it('logs session_left when the screen unmounts mid-session', async () => {
    const { unmount } = renderDepartures();

    unmount();
    await waitTick();

    expect(mockLogAppEvent).toHaveBeenCalledWith('user-1', 'session_left', {
      session_id: 's-1',
      elapsed: 12,
      phase: 'inhale',
      state: 'running',
    });
  });

  it('does not log session_left after Exit', async () => {
    const { result, unmount } = renderDepartures();

    act(() => result.current.markEnded());
    unmount();
    await waitTick();

    expect(mockLogAppEvent).not.toHaveBeenCalled();
  });

  it('does not log session_left after the session completed', async () => {
    const { rerender, unmount } = renderDepartures();
    rerender({ userId: 'user-1', inProgress: false, properties: {} });

    unmount();
    await waitTick();

    expect(mockLogAppEvent).not.toHaveBeenCalled();
  });

  it('does not log session_left for the Strict Mode development remount', async () => {
    renderDepartures({}, true);

    await waitTick();

    expect(mockLogAppEvent).not.toHaveBeenCalled();
  });

  it('starts counting again after resetDepartures', () => {
    const { result } = renderDepartures();

    act(() => setVisibility('hidden'));
    act(() => setVisibility('visible'));
    act(() => result.current.markEnded());
    act(() => result.current.resetDepartures());
    act(() => setVisibility('hidden'));

    expect(mockLogAppEventOnPageHide).toHaveBeenCalledTimes(2);
    expect(mockLogAppEventOnPageHide.mock.calls[1][2]).toMatchObject({ hide_count: 1 });
  });
});
