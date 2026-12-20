import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import manifestSource from '../../public/manifest.webmanifest?raw';
import offlineSource from '../../public/offline.html?raw';
import swSource from '../../public/sw.js?raw';
import { registerServiceWorker } from './register';

type Icon = { src: string; sizes: string; type: string; purpose: string };

function pngSize(path: string): [number, number] {
  const data = readFileSync(new URL(path, import.meta.url));
  expect(data.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

type Listener = (event: Record<string, unknown>) => void;

function loadWorker(network: (request: FakeRequest) => Promise<Response>) {
  const listeners: Record<string, Listener> = {};
  const stored = new Map<string, Map<string, Response>>();
  const caches = {
    open: vi.fn(async (name: string) => {
      const cache = stored.get(name) ?? new Map<string, Response>();
      stored.set(name, cache);
      return {
        addAll: vi.fn(async (urls: string[]) => {
          for (const url of urls) cache.set(url, new Response(`cached ${url}`));
        }),
        put: vi.fn(async (url: string, response: Response) => {
          cache.set(url, response);
        }),
      };
    }),
    match: vi.fn(async (url: string) => {
      for (const cache of stored.values()) {
        const hit = cache.get(url);
        if (hit) return hit;
      }
      return undefined;
    }),
    keys: vi.fn(async () => [...stored.keys()]),
    delete: vi.fn(async (name: string) => stored.delete(name)),
  };
  const self = {
    location: { origin: 'https://homeservice.uz' },
    addEventListener: (type: string, listener: Listener) => {
      listeners[type] = listener;
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  new Function('self', 'caches', 'fetch', swSource)(self, caches, network);
  return { listeners, caches, stored };
}

type FakeRequest = { url: string; method: string; mode: string };

function fetchEvent(url: string, mode = 'navigate', method = 'GET') {
  const request: FakeRequest = { url: `https://homeservice.uz${url}`, method, mode };
  let answer: Promise<Response> | undefined;
  return {
    event: { request, respondWith: (value: Promise<Response>) => (answer = value) },
    answer: () => answer,
  };
}

async function settle(listeners: Record<string, Listener>, type: string) {
  let work: Promise<unknown> = Promise.resolve();
  listeners[type]({ waitUntil: (value: Promise<unknown>) => (work = value) });
  await work;
}

describe('installable app', () => {
  it('lists separate any and maskable icons and the store categories', () => {
    const manifest = JSON.parse(manifestSource) as { icons: Icon[]; categories: string[] };
    expect(manifest.categories).toEqual(['lifestyle', 'utilities']);
    const any = manifest.icons.filter((icon) => icon.purpose === 'any');
    const maskable = manifest.icons.filter((icon) => icon.purpose === 'maskable');
    expect(any.map((icon) => icon.src)).toEqual(['/icon-192.png', '/icon-512.png']);
    expect(maskable).toEqual([
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ]);
    expect(manifest.icons.every((icon) => icon.purpose === 'any' || icon.purpose === 'maskable')).toBe(true);
  });

  it('ships a 512 px maskable icon', () => {
    expect(pngSize('../../public/icon-maskable-512.png')).toEqual([512, 512]);
  });

  it('has a simple offline page in Uzbek', () => {
    expect(offlineSource).toContain('<html lang="uz">');
    expect(offlineSource).toContain("Internet yo'q");
    expect(offlineSource).not.toMatch(/<!--|<script/);
  });
});

describe('service worker', () => {
  it('keeps the offline page when it installs', async () => {
    const { listeners, stored } = loadWorker(() => Promise.reject(new TypeError('offline')));
    await settle(listeners, 'install');
    const cached = [...stored.values()].flatMap((cache) => [...cache.keys()]);
    expect(cached).toEqual(['/offline.html']);
  });

  it('shows the offline page when a page cannot load', async () => {
    const { listeners } = loadWorker(() => Promise.reject(new TypeError('offline')));
    await settle(listeners, 'install');
    const { event, answer } = fetchEvent('/mijoz/buyurtmalar');
    listeners.fetch(event);
    expect(await (await answer())!.text()).toBe('cached /offline.html');
  });

  it('serves the page from the network when it is online', async () => {
    const network = vi.fn(async () => new Response('fresh page'));
    const { listeners } = loadWorker(network);
    const { event, answer } = fetchEvent('/yordam');
    listeners.fetch(event);
    expect(await (await answer())!.text()).toBe('fresh page');
  });

  it('never touches API requests or files', async () => {
    const network = vi.fn(async () => new Response('x'));
    const { listeners, caches } = loadWorker(network);
    for (const [url, mode, method] of [
      ['/api/auth/me', 'navigate', 'GET'],
      ['/api/orders', 'cors', 'POST'],
      ['/api/orders/1', 'same-origin', 'GET'],
      ['/assets/index.js', 'no-cors', 'GET'],
    ]) {
      const { event, answer } = fetchEvent(url, mode, method);
      listeners.fetch(event);
      expect(answer(), url).toBeUndefined();
    }
    expect(network).not.toHaveBeenCalled();
    expect(caches.open).not.toHaveBeenCalled();
  });

  it('drops caches of older versions when it activates', async () => {
    const { listeners, stored } = loadWorker(() => Promise.reject(new TypeError('offline')));
    stored.set('hs-offline-old', new Map());
    await settle(listeners, 'install');
    await settle(listeners, 'activate');
    expect(stored.has('hs-offline-old')).toBe(false);
    expect(stored.size).toBe(1);
  });
});

describe('service worker registration', () => {
  function fakeNavigator() {
    return { serviceWorker: { register: vi.fn(async () => undefined) } };
  }

  it('registers the worker after the page loads in a production build', () => {
    const nav = fakeNavigator();
    registerServiceWorker(true, nav as unknown as Navigator);
    expect(nav.serviceWorker.register).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    expect(nav.serviceWorker.register).toHaveBeenCalledWith('/sw.js');
  });

  it('does nothing in development or without service worker support', () => {
    const nav = fakeNavigator();
    registerServiceWorker(false, nav as unknown as Navigator);
    registerServiceWorker(true, {} as Navigator);
    window.dispatchEvent(new Event('load'));
    expect(nav.serviceWorker.register).not.toHaveBeenCalled();
  });
});
