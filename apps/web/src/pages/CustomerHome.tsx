import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useMe } from '../auth/hooks';
import { CategoryCards } from '../components/CategoryCards';
import { CustomerScreen } from '../components/CustomerScreen';
import { DesktopHero, DesktopServices } from '../components/DesktopHome';
import { CheckIcon, Chevron, WarningIcon } from '../components/icons';
import { useT } from '../i18n/LanguageProvider';
import { prefersReducedMotion } from '../motion';
import { AccentPicker } from '../components/AccentPicker';

function useTakingTurns(count: number, ms: number): number {
  const [lit, setLit] = useState(-1);
  useEffect(() => {
    if (prefersReducedMotion()) {
      return;
    }
    setLit(0);
    const timer = window.setInterval(() => setLit((value) => (value + 1) % count), ms);
    return () => window.clearInterval(timer);
  }, [count, ms]);
  return lit;
}

export default function CustomerHome() {
  const t = useT();
  const me = useMe();
  const steps = [t.home.how.choose, t.home.how.accept, t.home.how.confirm];
  const lit = useTakingTurns(steps.length, 1400);
  const trust = [t.home.trust.price, t.home.trust.material, t.home.trust.checked];
  return (
    <CustomerScreen title={t.nav.home}>
      <div className="hidden flex-col gap-10 lg:flex">
        <DesktopHero
          title={t.customer.greeting(me.data?.fullName ?? '')}
          lead={t.site.home.customerLead}
          role="CUSTOMER"
        />
        <Link
          to="/mijoz/shoshilinch"
          className="press flex min-h-[72px] items-center gap-4 rounded-[22px] bg-gradient-to-br from-[#dc2626] to-[#a51616] px-6 py-4 text-white no-underline"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-white/20">
            <WarningIcon />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-display text-xl leading-snug font-semibold">{t.home.urgent}</span>
            <span className="text-base leading-snug text-white">{t.home.urgentHint}</span>
          </span>
          <Chevron />
        </Link>
        <section aria-labelledby="desktop-customer-services" className="flex flex-col gap-6">
          <h2
            id="desktop-customer-services"
            className="m-0 font-display text-[36px] leading-tight font-bold tracking-tight"
          >
            {t.site.home.servicesTitle}
          </h2>
          <DesktopServices role="CUSTOMER" />
        </section>
      </div>
      <div className="flex flex-col gap-5 lg:hidden">
        <div className="flex flex-col gap-1">
          <p className="m-0 text-sm leading-snug text-muted">
            {t.customer.greeting(me.data?.fullName ?? '')}
          </p>
          <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
            {t.customer.title}
          </h1>
        </div>
        <ul aria-label={t.home.trustLabel} className="m-0 -mt-1 flex list-none flex-wrap gap-2 p-0">
          {trust.map((text, index) => (
            <li
              key={text}
              style={{ '--i': index } as CSSProperties}
              className="rise flex h-8 items-center gap-1.5 rounded-full bg-brand-tint px-3 text-[13px] font-semibold text-brand-ink"
            >
              <CheckIcon />
              {text}
            </li>
          ))}
        </ul>
        <Link
          to="/mijoz/shoshilinch"
          style={{ '--i': 3 } as CSSProperties}
          className="sos-ring press rise relative box-border flex min-h-[72px] w-full items-center gap-3.5 rounded-[22px] bg-gradient-to-br from-[#dc2626] to-[#a51616] p-3.5 text-white no-underline shadow-[0_18px_34px_-16px_rgb(220_38_38/0.85)]"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-white/20">
            <WarningIcon />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-display text-lg leading-snug font-semibold">{t.home.urgent}</span>
            <span className="text-sm leading-snug text-white">{t.home.urgentHint}</span>
          </span>
          <Chevron />
        </Link>
        <CategoryCards offset={4} />
        <section className="flex flex-col gap-3">
          <h2 id="how-title" className="m-0 font-display text-lg leading-snug font-semibold">
            {t.home.howTitle}
          </h2>
          <ol
            aria-labelledby="how-title"
            style={{ '--i': 6 } as CSSProperties}
            className="glass rise m-0 box-border flex list-none flex-col gap-1 rounded-[22px] p-2"
          >
            {steps.map((text, index) => (
              <li
                key={text}
                className={`flex min-h-12 items-center gap-3 rounded-[16px] px-3 text-base font-medium transition-colors duration-300 ${
                  lit === index ? 'bg-brand text-on-brand' : 'text-ink'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-on-accent"
                >
                  {index + 1}
                </span>
                {text}
              </li>
            ))}
          </ol>
        </section>
        <AccentPicker />
      </div>
    </CustomerScreen>
  );
}
