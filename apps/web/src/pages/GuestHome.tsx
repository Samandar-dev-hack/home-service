import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { accountDeletedPending, clearAccountDeleted } from '../auth/farewell';
import { withNext } from '../auth/next';
import { categories } from '../catalog/categories';
import { isServiceKey, useCatalog } from '../catalog/hooks';
import { AppHeader } from '../components/AppHeader';
import { Backdrop } from '../components/Backdrop';
import { CategoryIcon } from '../components/CategoryIcon';
import { DesktopHero, DesktopSections } from '../components/DesktopHome';
import { HelpLink } from '../components/HelpLink';
import { LegalLinks } from '../components/LegalLinks';
import { CheckIcon, ShieldIcon, WarningIcon } from '../components/icons';
import { PriceTag } from '../components/PriceTag';
import { PageTitle } from '../components/PageTitle';
import { DistrictsBlock, HomeFaq, HomeStatsBlock, MastersCta, RecentJobs } from '../components/Showcase';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';

const primaryLink =
  'press sheen box-border flex h-12 flex-1 items-center justify-center rounded-[14px] border-0 bg-accent px-4 text-base font-semibold text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]';

function Services() {
  const t = useT();
  const catalog = useCatalog();
  if (catalog.isPending) {
    return <Loading />;
  }
  if (catalog.isError) {
    return <LoadError error={catalog.error} onRetry={() => catalog.refetch()} />;
  }
  return (
    <>
      {categories.map((category, index) => {
        const services = catalog.data.filter(
          (service) => service.category === category.slug && isServiceKey(service.key),
        );
        const titleId = `guest-${category.slug}`;
        return (
          <div
            key={category.slug}
            style={{ '--i': index + 3 } as CSSProperties}
            className="glass rise box-border flex flex-col overflow-hidden rounded-[22px]"
          >
            <h3
              id={titleId}
              className="m-0 flex items-center gap-3 border-b border-line px-4 py-3 font-display text-lg leading-snug font-semibold"
            >
              <span
                className={`flex size-10 shrink-0 items-center justify-center rounded-[12px] ${
                  category.slug === 'elektr' ? 'bg-accent text-on-accent' : 'bg-brand-tint text-brand-ink'
                }`}
              >
                <CategoryIcon slug={category.slug} size={22} />
              </span>
              {t.categories.titles[category.titleKey]}
            </h3>
            <ul aria-labelledby={titleId} className="m-0 flex list-none flex-col p-0">
              {services.map((service) => (
                <li key={service.key} className="border-b border-line last:border-b-0">
                  <Link
                    to={withNext('/royxatdan-otish', `/mijoz/buyurtma?xizmat=${service.key}`)}
                    className="box-border flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left text-ink no-underline transition-colors active:bg-brand-tint/60"
                  >
                    <span data-name className="min-w-0 flex-1 text-[15px] leading-snug font-semibold">
                      {isServiceKey(service.key) && t.categories.services[service.key]}
                    </span>
                    <PriceTag service={service} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

export default function GuestHome() {
  const t = useT();
  const trust = [t.home.trust.price, t.home.trust.material, t.home.trust.checked];
  const steps = [t.guest.how.order, t.guest.how.take, t.guest.how.come, t.guest.how.pay];
  const [farewell, setFarewell] = useState(false);
  useEffect(() => {
    if (accountDeletedPending()) {
      clearAccountDeleted();
      setFarewell(true);
    }
  }, []);
  const farewellNote = farewell && (
    <p className="pop m-0 flex items-center gap-2 rounded-[16px] bg-ok/12 px-4 py-3 text-base font-semibold text-ok">
      <CheckIcon size={18} />
      {t.account.done}
    </p>
  );
  return (
    <>
      <PageTitle>{t.guest.title}</PageTitle>
      <Backdrop withSpheres />
      <div data-desktop-home className="hidden lg:block">
        <SiteHeader withLogout={false} />
        <main className="page-enter relative z-[1] mx-auto flex max-w-[1200px] flex-col gap-24 px-10 pt-10 pb-24 font-sans text-ink">
          <div role="status" className="empty:hidden">
            {farewellNote}
          </div>
          <DesktopHero title={t.site.home.headline} lead={t.site.home.lead} role={undefined} />
          <DesktopSections />
        </main>
        <SiteFooter />
      </div>
      <div className="lg:hidden">
        <main className="page-enter relative z-[1] mx-auto flex min-h-screen w-full max-w-[420px] flex-col gap-6 px-5 pt-[max(20px,env(safe-area-inset-top))] pb-10 font-sans text-ink">
          <AppHeader withLogout={false} />

          <div role="status" className="empty:-mb-6">
            {farewellNote}
          </div>

          <section className="rise relative box-border flex flex-col gap-5 overflow-hidden rounded-[28px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_78%,black)] px-5 pt-6 pb-5 text-on-brand shadow-[0_22px_40px_-20px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]">
            <span
              aria-hidden="true"
              className="absolute -top-6 -right-6 flex size-28 rotate-12 items-center justify-center rounded-[32px] bg-accent/90 text-on-accent"
            >
              <CategoryIcon slug="elektr" size={56} />
            </span>
            <h1 className="relative m-0 pr-16 font-display text-[32px] leading-[1.08] font-bold tracking-tight">
              {t.guest.headline}
            </h1>
            <p className="relative m-0 text-base leading-snug text-on-brand">{t.guest.lead}</p>
            <div className="relative flex gap-3">
              <Link to="/royxatdan-otish" className={primaryLink}>
                {t.register.title}
              </Link>
              <Link
                to="/kirish"
                className="press box-border flex h-12 flex-1 items-center justify-center rounded-[14px] border-[1.5px] border-on-brand/70 px-4 text-base font-semibold text-on-brand no-underline"
              >
                {t.login.title}
              </Link>
            </div>
          </section>

          <ul aria-label={t.home.trustLabel} className="m-0 -mt-2 flex list-none flex-wrap gap-2 p-0">
            {trust.map((text, index) => (
              <li
                key={text}
                style={{ '--i': index + 1 } as CSSProperties}
                className="rise flex h-8 items-center gap-1.5 rounded-full bg-brand-tint px-3 text-[13px] font-semibold text-brand-ink"
              >
                <CheckIcon />
                {text}
              </li>
            ))}
          </ul>

          <section aria-labelledby="guest-services" className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2
                id="guest-services"
                className="m-0 font-display text-[22px] leading-snug font-bold tracking-tight"
              >
                {t.guest.servicesTitle}
              </h2>
              <p className="m-0 text-sm leading-snug text-muted">{t.guest.servicesHint}</p>
            </div>
            <Services />
            <p className="m-0 text-sm leading-snug text-muted">{t.categories.priceNote}</p>
          </section>

          <RecentJobs />
          <HomeStatsBlock />

          <section aria-labelledby="guest-how" className="flex flex-col gap-3">
            <h2 id="guest-how" className="m-0 font-display text-[22px] leading-snug font-bold tracking-tight">
              {t.home.howTitle}
            </h2>
            <ol
              aria-labelledby="guest-how"
              className="glass m-0 box-border flex list-none flex-col rounded-[22px] p-4"
            >
              {steps.map((text, index) => (
                <li key={text} className="relative flex gap-3.5 pb-5 last:pb-0">
                  {index < steps.length - 1 && (
                    <span aria-hidden="true" className="absolute top-8 bottom-0 left-[15px] w-0.5 bg-line" />
                  )}
                  <span
                    aria-hidden="true"
                    className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-brand font-display text-sm font-bold text-on-brand"
                  >
                    {index + 1}
                  </span>
                  <span className="pt-1 text-base leading-snug font-medium">{text}</span>
                </li>
              ))}
            </ol>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              <li className="flex min-h-9 items-center gap-1.5 rounded-full bg-ok/12 px-3 text-sm font-semibold text-ok">
                <ShieldIcon size={16} />
                {t.guest.warranty}
              </li>
              <li className="flex min-h-9 items-center gap-1.5 rounded-full bg-error/10 px-3 text-sm font-semibold text-error">
                <WarningIcon size={16} />
                {t.guest.urgent}
              </li>
            </ul>
          </section>

          <DistrictsBlock />
          <HomeFaq />

          <section className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
            <p className="m-0 text-base leading-snug">{t.guest.ctaHint}</p>
            <Link to="/royxatdan-otish" className={primaryLink}>
              {t.guest.cta}
            </Link>
          </section>

          <MastersCta />

          <HelpLink />
        </main>
        <footer className="relative z-[1] mx-auto w-full max-w-[420px] px-5 pb-[max(24px,env(safe-area-inset-bottom))] font-sans">
          <LegalLinks />
        </footer>
      </div>
    </>
  );
}
