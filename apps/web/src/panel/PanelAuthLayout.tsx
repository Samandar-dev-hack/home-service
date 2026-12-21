import type { ReactNode } from 'react';
import type { AuthPhase } from '../components/AuthLayout';
import { Backdrop } from '../components/Backdrop';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Logo } from '../components/Logo';
import { PageTitle } from '../components/PageTitle';
import { ThemeToggle } from '../components/ThemeToggle';
import { useT } from '../i18n/LanguageProvider';

function Mark() {
  return (
    <svg
      viewBox="0 0 96 96"
      aria-hidden="true"
      className="pointer-events-none absolute -top-[10%] -right-[5%] w-[min(40%,190px)] lg:top-[12%] lg:-right-[9%] lg:w-[min(66%,420px)]"
    >
      <path
        d="M20 46 L48 22 L76 46"
        fill="none"
        stroke="rgb(255 255 255 / 0.2)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28 44 V69 Q28 75 34 75 H62 Q68 75 68 69 V44"
        fill="none"
        stroke="rgb(255 255 255 / 0.2)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon
        points="53,34 38,55 47.5,55 44,68 59,47 49.5,47"
        fill="#FFD60A"
        stroke="#FFD60A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PanelAuthLayout({
  title,
  children,
  phase = 'idle',
  status,
}: {
  title: string;
  children: ReactNode;
  phase?: AuthPhase;
  status?: string;
  shake?: number;
}) {
  const t = useT();
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <Backdrop withDots />
      <main className="relative z-[1] mx-auto box-border grid min-h-screen w-full max-w-[1200px] gap-5 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-6 font-sans text-ink lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] lg:gap-10 lg:px-8 lg:py-8">
        <section
          aria-label={t.panel.title}
          className="relative box-border flex min-h-[220px] flex-col justify-between gap-8 overflow-hidden rounded-[28px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_92%,white)] to-[color-mix(in_srgb,var(--color-brand)_62%,black)] p-6 text-on-brand shadow-[0_30px_60px_-30px_color-mix(in_srgb,var(--color-brand)_90%,transparent)] lg:p-10"
        >
          <Mark />
          <div className="relative flex items-center gap-3">
            <Logo size={44} />
            <span className="font-display text-xl font-bold tracking-tight">{t.common.appName}</span>
          </div>
          <div className="relative flex max-w-[30ch] flex-col gap-3">
            <p className="m-0 font-display text-[clamp(34px,5.2vw,60px)] leading-[1.02] font-bold tracking-[-0.03em]">
              {t.panel.title}
            </p>
            <p className="m-0 text-base leading-relaxed text-on-brand/90 lg:text-lg">{t.panel.login.lead}</p>
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="relative flex h-11 items-center justify-end gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          <div className="flex flex-1 flex-col justify-center pb-6">
            <div className="mx-auto flex w-full max-w-[440px] flex-col gap-4">
              <section
                data-phase={phase}
                className="glass rise box-border flex flex-col gap-5 rounded-[26px] p-5 sm:p-7"
              >
                <div className="flex flex-col gap-1">
                  <h1 className="m-0 font-display text-[30px] leading-tight font-bold tracking-tight">
                    {title}
                  </h1>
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
          </div>
        </div>
      </main>
    </>
  );
}
