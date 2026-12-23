import { useEffect, useRef, type ReactNode } from 'react';
import { useT } from '../i18n/LanguageProvider';
import { prefersReducedMotion } from '../motion';
import { Backdrop } from './Backdrop';
import { CheckOrbit } from './CheckOrbit';
import { CheckIcon } from './icons';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { Mascot, type MascotMood } from './Mascot';
import { PageTitle } from './PageTitle';
import { SiteFooter } from './SiteFooter';
import { GuestSiteHeader, SiteHeader } from './SiteHeader';
import { ThemeToggle } from './ThemeToggle';

export type AuthPhase = 'idle' | 'checking' | 'done';

type Props = {
  title: string;
  children: ReactNode;
  phase?: AuthPhase;
  status?: string;
  mood?: MascotMood;
  shake?: number;
  member?: boolean;
};

export function AuthLayout({
  title,
  children,
  phase = 'idle',
  status,
  mood,
  shake = 0,
  member = false,
}: Props) {
  const t = useT();
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    if (shake === 0 || prefersReducedMotion()) {
      return;
    }
    card.current?.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-10px)' },
        { transform: 'translateX(9px)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 420, easing: 'ease-out' },
    );
  }, [shake]);

  return (
    <>
      <PageTitle>{title}</PageTitle>
      <Backdrop withSpheres withDots />
      <div className="hidden lg:block">{member ? <SiteHeader /> : <GuestSiteHeader />}</div>
      <main
        className={`page-enter relative z-[1] mx-auto flex min-h-screen w-full max-w-[420px] flex-col gap-5 px-5 pt-[max(24px,env(safe-area-inset-top))] pb-6 font-sans text-ink ${
          member
            ? 'lg:min-h-[calc(100vh-76px)] lg:max-w-[520px] lg:py-16'
            : 'lg:grid lg:min-h-[calc(100vh-76px)] lg:max-w-[1200px] lg:grid-cols-2 lg:items-center lg:gap-16 lg:px-10 lg:py-16'
        }`}
      >
        {!member && (
          <section className="hidden flex-col gap-6 rounded-[36px] bg-brand p-12 text-on-brand lg:flex">
            <Logo size={56} />
            <h2 className="m-0 font-display text-[44px] leading-[1.05] font-bold tracking-tight">
              {t.guest.headline}
            </h2>
            <p className="m-0 text-lg leading-relaxed text-on-brand/90">{t.guest.lead}</p>
            <ul className="m-0 flex list-none flex-col gap-3 p-0 text-base font-semibold">
              {[t.home.trust.price, t.home.trust.checked, t.guest.warranty].map((text) => (
                <li key={text} className="flex items-center gap-2.5">
                  <CheckIcon size={18} />
                  {text}
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="relative flex h-11 items-center justify-between gap-3 lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo />
            <span className="truncate font-display text-[19px] font-bold tracking-tight">
              {t.common.appName}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-center pb-10 lg:pb-0">
          <section
            ref={card}
            data-phase={phase}
            className={`glass rise box-border flex flex-col gap-5 rounded-[26px] p-5 transition-shadow duration-500 ${
              phase === 'done'
                ? 'shadow-[0_0_0_2px_rgb(23_117_74/0.55),0_24px_60px_-20px_rgb(23_117_74/0.7)]'
                : ''
            }`}
          >
            <div className="flex flex-col items-center gap-3 text-center">
              {phase === 'idle' ? <Mascot mood={mood} /> : <CheckOrbit done={phase === 'done'} />}
              <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">{title}</h1>
              <p
                role="status"
                className={`m-0 min-h-5 text-sm font-semibold ${phase === 'done' ? 'text-ok' : 'text-muted'}`}
              >
                {phase === 'idle' ? '' : status}
              </p>
            </div>
            {children}
          </section>
        </div>
      </main>
      <div className="hidden lg:block">
        <SiteFooter />
      </div>
    </>
  );
}
