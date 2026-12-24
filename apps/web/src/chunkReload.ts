const KEY = 'hs.chunkReloadAt';
const WINDOW_MS = 10_000;

function lastReload(): number {
  try {
    return Number(sessionStorage.getItem(KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function remember(at: number): void {
  try {
    sessionStorage.setItem(KEY, String(at));
  } catch {
    return;
  }
}

export function installChunkReload(win: Window, now: () => number = Date.now): void {
  let memory = 0;
  win.addEventListener('vite:preloadError', (event) => {
    const at = now();
    const previous = Math.max(lastReload(), memory);
    if (at - previous < WINDOW_MS) {
      return;
    }
    event.preventDefault();
    memory = at;
    remember(at);
    win.location.reload();
  });
}
