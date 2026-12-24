import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installChunkReload } from './chunkReload';

function fakeWindow() {
  const target = new EventTarget();
  const reload = vi.fn();
  const win = Object.assign(target, { location: { reload } }) as unknown as Window;
  return { win, reload };
}

function fire(win: Window): Event {
  const event = new Event('vite:preloadError', { cancelable: true });
  win.dispatchEvent(event);
  return event;
}

describe('installChunkReload', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it('reloads once when a lazy chunk fails', () => {
    const { win, reload } = fakeWindow();
    installChunkReload(win, () => 1_000_000);
    const event = fire(win);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('does not reload again within 10 seconds', () => {
    let now = 1_000_000;
    const { win, reload } = fakeWindow();
    installChunkReload(win, () => now);
    fire(win);
    now += 5_000;
    fire(win);
    expect(reload).toHaveBeenCalledTimes(1);
    now += 6_000;
    fire(win);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('still reloads when storage is unavailable', () => {
    const { win, reload } = fakeWindow();
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    installChunkReload(win, () => 1_000_000);
    fire(win);
    expect(reload).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe('installChunkReload inside the 10 second window', () => {
  beforeEach(() => sessionStorage.clear());

  it('lets the import fail normally instead of hiding the error', () => {
    let now = 1_000_000;
    const { win, reload } = fakeWindow();
    installChunkReload(win, () => now);
    fire(win);
    now += 3_000;
    const second = fire(win);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(second.defaultPrevented).toBe(false);
  });
});
