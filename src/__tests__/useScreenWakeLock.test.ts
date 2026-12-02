import { renderHook, act } from '@testing-library/react';
import { useScreenWakeLock } from '@/hooks/useScreenWakeLock';

interface FakeSentinel {
  released: boolean;
  release: jest.Mock<Promise<void>, []>;
}

let visibility: DocumentVisibilityState = 'visible';
let sentinels: FakeSentinel[] = [];
const mockRequest = jest.fn();

function makeSentinel(): FakeSentinel {
  const sentinel: FakeSentinel = {
    released: false,
    release: jest.fn(async () => {
      sentinel.released = true;
    }),
  };
  sentinels.push(sentinel);
  return sentinel;
}

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  document.dispatchEvent(new Event('visibilitychange'));
}

const flush = () => act(async () => {
  await Promise.resolve();
});

beforeAll(() => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  });
});

beforeEach(() => {
  visibility = 'visible';
  sentinels = [];
  mockRequest.mockReset();
  mockRequest.mockImplementation(async () => makeSentinel());
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request: mockRequest },
  });
});

afterEach(() => {
  delete (navigator as unknown as { wakeLock?: unknown }).wakeLock;
});

describe('useScreenWakeLock', () => {
  it('requests a screen lock while active', async () => {
    const { result } = renderHook(() => useScreenWakeLock(true));
    await flush();

    expect(mockRequest).toHaveBeenCalledWith('screen');
    expect(result.current.current).toBe(true);
  });

  it('does nothing while inactive', async () => {
    const { result } = renderHook(() => useScreenWakeLock(false));
    await flush();

    expect(mockRequest).not.toHaveBeenCalled();
    expect(result.current.current).toBe(false);
  });

  it('releases the lock when it becomes inactive', async () => {
    const { rerender } = renderHook(({ active }) => useScreenWakeLock(active), {
      initialProps: { active: true },
    });
    await flush();

    rerender({ active: false });

    expect(sentinels[0].release).toHaveBeenCalledTimes(1);
  });

  it('releases the lock on unmount', async () => {
    const { unmount } = renderHook(() => useScreenWakeLock(true));
    await flush();

    unmount();

    expect(sentinels[0].release).toHaveBeenCalledTimes(1);
  });

  it('requests again when the page returns after the browser dropped the lock', async () => {
    renderHook(() => useScreenWakeLock(true));
    await flush();

    // Browsers release screen locks when the page is hidden.
    sentinels[0].released = true;
    act(() => setVisibility('hidden'));
    await flush();
    expect(mockRequest).toHaveBeenCalledTimes(1);

    act(() => setVisibility('visible'));
    await flush();
    expect(mockRequest).toHaveBeenCalledTimes(2);
  });

  it('does not request a second lock while one is held', async () => {
    renderHook(() => useScreenWakeLock(true));
    await flush();

    act(() => setVisibility('visible'));
    await flush();

    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it('waits for the page to be visible before requesting', async () => {
    visibility = 'hidden';
    renderHook(() => useScreenWakeLock(true));
    await flush();
    expect(mockRequest).not.toHaveBeenCalled();

    act(() => setVisibility('visible'));
    await flush();
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });

  it('releases a lock that is granted after the session stopped needing it', async () => {
    let grant: (sentinel: FakeSentinel) => void = () => {};
    mockRequest.mockImplementation(() => new Promise((resolve) => { grant = resolve; }));

    const { result, rerender } = renderHook(({ active }) => useScreenWakeLock(active), {
      initialProps: { active: true },
    });
    rerender({ active: false });

    const late = makeSentinel();
    await act(async () => {
      grant(late);
      await Promise.resolve();
    });

    expect(late.release).toHaveBeenCalledTimes(1);
    expect(result.current.current).toBe(false);
  });

  it('keeps working when the browser refuses the lock', async () => {
    mockRequest.mockRejectedValue(new DOMException('Battery saver', 'NotAllowedError'));

    const { result } = renderHook(() => useScreenWakeLock(true));
    await flush();

    expect(result.current.current).toBe(false);
  });

  it('does nothing in browsers without the Screen Wake Lock API', async () => {
    delete (navigator as unknown as { wakeLock?: unknown }).wakeLock;

    const { result } = renderHook(() => useScreenWakeLock(true));
    await flush();

    expect(mockRequest).not.toHaveBeenCalled();
    expect(result.current.current).toBe(false);
  });
});
