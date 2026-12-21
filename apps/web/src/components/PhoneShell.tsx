import { useEffect, useState, type ReactNode } from 'react';
import { savedLanguage, useDictionary } from '../i18n/LanguageProvider';
import type { LanguageCode } from '../i18n/languages';
import { isPanelHost } from '../panel/host';
import { readSetting } from '../storage';

const WIDE_QUERY = '(min-width: 600px) and (hover: hover) and (pointer: fine)';
const SCREEN_WIDTH = 390;
const SCREEN_HEIGHT = 844;
const BEZEL = 12;
const MARGIN = 24;
const CAPTION_SPACE = 36;
const BODY_WIDTH = SCREEN_WIDTH + BEZEL * 2;
const BODY_HEIGHT = SCREEN_HEIGHT + BEZEL * 2;

function isWide(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(WIDE_QUERY).matches;
}

export function isFullWidthPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function isTopLevel(): boolean {
  return window.self === window.top;
}

export function shouldReframe(pathname: string): boolean {
  return !isPanelHost() && isTopLevel() && isWide() && !isFullWidthPath(pathname);
}

function useWide(): boolean {
  const [wide, setWide] = useState(isWide);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia(WIDE_QUERY);
    const update = () => setWide(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}

function useSavedLanguage(): [LanguageCode, () => void] {
  const [language, setLanguage] = useState(savedLanguage);
  const refresh = () => {
    setLanguage(savedLanguage());
    applyTheme();
  };
  useEffect(() => {
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return [language, refresh];
}

function applyTheme(): void {
  const saved = readSetting('hs.theme');
  if ((saved === 'light' || saved === 'dark') && document.documentElement.dataset.theme !== saved) {
    document.documentElement.dataset.theme = saved;
  }
}

function useScale(): number {
  const [scale, setScale] = useState(() => fitScale());
  useEffect(() => {
    const update = () => setScale(fitScale());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return scale;
}

function fitScale(): number {
  const room = window.innerHeight - MARGIN * 2 - CAPTION_SPACE;
  return Math.min(1, room / BODY_HEIGHT);
}

function currentUrl(): string {
  return window.location.pathname + window.location.search + window.location.hash;
}

export function PhoneShell({ onLeave }: { onLeave?: () => void }) {
  const [language, refreshLanguage] = useSavedLanguage();
  const scale = useScale();
  const [src] = useState(currentUrl);
  const [, t] = useDictionary(language);
  const caption = t.phoneView;

  const syncOuter = (frame: HTMLIFrameElement | null) => {
    try {
      const inner = frame?.contentWindow?.location;
      if (!inner || inner.href === 'about:blank') {
        return;
      }
      const next = inner.pathname + inner.search + inner.hash;
      if (next !== currentUrl()) {
        window.history.replaceState(null, '', next);
      }
      if (isFullWidthPath(inner.pathname)) {
        onLeave?.();
      }
    } catch {
      return;
    }
  };

  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      syncOuter(frame);
      refreshLanguage();
    }, 500);
    return () => window.clearInterval(timer);
  }, [frame]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ground">
      <div
        style={{
          width: BODY_WIDTH * scale,
          height: BODY_HEIGHT * scale,
        }}
      >
        <div
          className="relative box-border rounded-[48px] shadow-2xl"
          style={{
            width: BODY_WIDTH,
            height: BODY_HEIGHT,
            padding: BEZEL,
            backgroundColor: '#0A0F1C',
            outline: '1px solid var(--color-line)',
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-[4px] h-[6px] w-20 -translate-x-1/2 rounded-full"
            style={{ backgroundColor: '#1F2937' }}
          />
          <iframe
            ref={setFrame}
            title={caption}
            src={src}
            width={SCREEN_WIDTH}
            height={SCREEN_HEIGHT}
            onLoad={(event) => {
              syncOuter(event.currentTarget);
              refreshLanguage();
            }}
            className="block rounded-[36px] border-0 bg-surface"
          />
        </div>
      </div>
      <p className="mt-3 text-[14px] leading-5 text-muted">{caption}</p>
    </div>
  );
}

export function PhoneFrameGate({ children }: { children: ReactNode }) {
  const wide = useWide();
  const [framed, setFramed] = useState(() => !isPanelHost() && !isFullWidthPath(window.location.pathname));
  if (wide && framed && isTopLevel()) {
    return <PhoneShell onLeave={() => setFramed(false)} />;
  }
  return children;
}
