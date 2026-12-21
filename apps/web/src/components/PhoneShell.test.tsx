import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isPanelHost } from '../panel/host';
import { PhoneFrameGate, shouldReframe } from './PhoneShell';

vi.mock('../panel/host', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../panel/host')>()),
  isPanelHost: vi.fn(() => false),
}));

function stubDevice(width: number, mouse: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      const minWidth = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);
      const needsMouse = query.includes('hover: hover') && query.includes('pointer: fine');
      return {
        matches: width >= minWidth && (!needsMouse || mouse),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
    }),
  );
}

function stubViewport(wide: boolean) {
  stubDevice(wide ? 1200 : 400, true);
}

function renderGate() {
  return render(
    <PhoneFrameGate>
      <p>real app</p>
    </PhoneFrameGate>,
  );
}

describe('phone frame on wide screens', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/kirish?x=1#top');
  });

  afterEach(() => {
    vi.mocked(isPanelHost).mockReturnValue(false);
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('shows the app inside a phone iframe at the current URL with a caption', () => {
    stubViewport(true);
    renderGate();
    const frame = screen.getByTitle("Telefon ko'rinishi");
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('src', '/kirish?x=1#top');
    expect(frame).toHaveAttribute('width', '390');
    expect(frame).toHaveAttribute('height', '844');
    expect(screen.getAllByText("Telefon ko'rinishi").length).toBeGreaterThan(0);
    expect(screen.queryByText('real app')).not.toBeInTheDocument();
  });

  it('shows admin pages full width without the frame', () => {
    window.history.replaceState(null, '', '/admin/buyurtmalar');
    stubViewport(true);
    const { container } = renderGate();
    expect(screen.getByText('real app')).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('leaves the frame when the page inside moves to the admin pages', () => {
    stubViewport(true);
    const { container } = renderGate();
    const frame = container.querySelector('iframe')!;
    Object.defineProperty(frame, 'contentWindow', {
      configurable: true,
      value: { location: { href: 'http://localhost/admin', pathname: '/admin', search: '', hash: '' } },
    });
    fireEvent.load(frame);
    expect(screen.getByText('real app')).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
    expect(window.location.pathname).toBe('/admin');
  });

  it('asks to go back into the frame when a wide window leaves the admin pages', () => {
    stubViewport(true);
    expect(shouldReframe('/kirish')).toBe(true);
    expect(shouldReframe('/admin/buyurtmalar')).toBe(false);
    stubViewport(false);
    expect(shouldReframe('/kirish')).toBe(false);
  });

  it('shows the frame in a 751 px wide window with a mouse', () => {
    stubDevice(751, true);
    const { container } = renderGate();
    expect(container.querySelector('iframe')).not.toBeNull();
  });

  it('shows no frame on a 900 px wide touch device', () => {
    stubDevice(900, false);
    const { container } = renderGate();
    expect(screen.getByText('real app')).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('never frames anything on the panel host, however wide the window is', () => {
    vi.mocked(isPanelHost).mockReturnValue(true);
    stubViewport(true);
    const { container } = renderGate();
    expect(screen.getByText('real app')).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
    expect(shouldReframe('/kirish')).toBe(false);
    expect(shouldReframe('/usta')).toBe(false);
  });

  it('shows the normal app on a narrow window', () => {
    stubViewport(false);
    const { container } = renderGate();
    expect(screen.getByText('real app')).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('shows the normal app inside a frame even when wide', () => {
    stubViewport(true);
    vi.spyOn(window, 'self', 'get').mockReturnValue({} as Window & typeof globalThis);
    const { container } = renderGate();
    expect(screen.getByText('real app')).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('writes the caption in the saved language and follows changes', async () => {
    stubViewport(true);
    localStorage.setItem('hs.lang', 'ru');
    renderGate();
    expect(await screen.findByTitle('Вид телефона')).toBeInTheDocument();
    act(() => {
      localStorage.setItem('hs.lang', 'en');
      window.dispatchEvent(new StorageEvent('storage', { key: 'hs.lang', newValue: 'en' }));
    });
    expect(await screen.findByTitle('Phone view')).toBeInTheDocument();
  });

  it('keeps the outer html lang in step with hs.lang', () => {
    stubViewport(true);
    localStorage.setItem('hs.lang', 'kk');
    renderGate();
    expect(document.documentElement.lang).toBe('kk');
  });

  it('applies hs.theme to the outer page when it changes', () => {
    stubViewport(true);
    document.documentElement.dataset.theme = 'light';
    renderGate();
    act(() => {
      localStorage.setItem('hs.theme', 'dark');
      window.dispatchEvent(new StorageEvent('storage', { key: 'hs.theme', newValue: 'dark' }));
    });
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
