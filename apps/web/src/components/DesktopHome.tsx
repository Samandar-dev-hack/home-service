import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { withNext } from '../auth/next';
import type { Role } from '../auth/types';
import { categories } from '../catalog/categories';
import { isServiceKey, useCatalog } from '../catalog/hooks';
import { useT } from '../i18n/LanguageProvider';
import { CategoryIcon } from './CategoryIcon';
import { PriceTag } from './PriceTag';
import { LoadError, Loading } from './QueryState';
import { ServiceSearch } from './ServiceSearch';
import { DistrictsBlock, HomeFaq, HomeStatsBlock, RecentJobs } from './Showcase';

const moreBase =
  'flex min-h-11 items-center self-start text-base font-semibold underline-offset-4 hover:underline';
const moreLink = `${moreBase} text-brand-ink`;

function HeroArt() {
  return (
    <>
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="pointer-events-none absolute top-6 -right-10 size-[560px] opacity-20"
      >
        <path
          d="M30 95 100 35l70 60v70a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6z"
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="pointer-events-none absolute top-28 right-20 size-[300px] text-accent"
      >
        <path d="M118 20 60 112h38l-14 68 58-96h-38z" fill="currentColor" />
      </svg>
    </>
  );
}

export function DesktopHero({ title, lead, role }: { title: string; lead: string; role: Role | undefined }) {
  const t = useT();
  return (
    <section className="relative overflow-hidden rounded-[36px] bg-brand px-14 pt-16 pb-14 text-on-brand">
      <HeroArt />
      <div className="relative flex flex-col gap-7">
        <h1 className="m-0 max-w-[11em] font-display text-[76px] leading-[0.98] font-bold tracking-[-0.035em]">
          {title}
        </h1>
        <p className="m-0 max-w-[32em] text-xl leading-relaxed text-on-brand/90">{lead}</p>
        <ServiceSearch role={role} />
        <ul className="m-0 flex list-none flex-wrap gap-6 p-0 text-[15px] text-on-brand/90">
          <li>{t.site.home.factPrice}</li>
          <li>{t.site.home.factUrgent}</li>
        </ul>
      </div>
    </section>
  );
}

export function DesktopServices({ role }: { role: Role | undefined }) {
  const t = useT();
  const catalog = useCatalog();
  if (catalog.isPending) {
    return <Loading />;
  }
  if (catalog.isError) {
    return <LoadError error={catalog.error} onRetry={() => catalog.refetch()} />;
  }
  const hrefFor = (key: string) => {
    const order = `/mijoz/buyurtma?xizmat=${key}`;
    return role === 'CUSTOMER' ? order : withNext('/royxatdan-otish', order);
  };
  return (
    <div className="grid grid-cols-2 gap-6">
      {categories.map((category) => {
        const titleId = `desktop-${category.slug}`;
        return (
          <div key={category.slug} className="glass box-border flex flex-col gap-5 rounded-[28px] p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 id={titleId} className="m-0 font-display text-[28px] font-bold">
                {t.categories.titles[category.titleKey]}
              </h3>
              <span
                aria-hidden="true"
                className={`flex size-14 items-center justify-center rounded-[16px] ${
                  category.slug === 'elektr' ? 'bg-accent text-on-accent' : 'bg-brand text-on-brand'
                }`}
              >
                <CategoryIcon slug={category.slug} size={28} />
              </span>
            </div>
            <ul aria-labelledby={titleId} className="m-0 flex list-none flex-col gap-2 p-0">
              {catalog.data
                .filter((service) => service.category === category.slug && isServiceKey(service.key))
                .map((service) => (
                  <li key={service.key}>
                    <Link
                      to={hrefFor(service.key)}
                      className="flex min-h-14 items-center justify-between gap-4 rounded-[14px] border border-line bg-surface px-5 py-3 text-ink no-underline transition-colors hover:border-brand"
                    >
                      <span className="text-base font-medium">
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
    </div>
  );
}

function Block({ title, children, id }: { title: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6">
      <h2 id={id} className="m-0 font-display text-[44px] leading-tight font-bold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

function InfoCard({
  title,
  text,
  to,
  tone,
}: {
  title: string;
  text: string;
  to: string;
  tone: 'plain' | 'brand';
}) {
  const t = useT();
  const id = `card-${to.slice(1)}`;
  return (
    <section
      aria-labelledby={id}
      className={`box-border flex flex-col gap-3 rounded-[28px] p-8 ${
        tone === 'brand' ? 'bg-brand text-on-brand' : 'glass text-ink'
      }`}
    >
      <h2 id={id} className="m-0 font-display text-[26px] leading-snug font-bold">
        {title}
      </h2>
      <p
        className={`m-0 flex-1 text-base leading-relaxed ${tone === 'brand' ? 'text-on-brand/90' : 'text-muted'}`}
      >
        {text}
      </p>
      <Link to={to} className={tone === 'brand' ? `${moreBase} text-on-brand` : moreLink}>
        {t.site.home.more}
      </Link>
    </section>
  );
}

export function DesktopSections() {
  const t = useT();
  const steps = [t.guest.how.order, t.guest.how.take, t.guest.how.come, t.guest.how.pay];
  return (
    <>
      <Block title={t.site.home.aboutTitle} id="desktop-about">
        <p className="m-0 max-w-[48em] text-lg leading-relaxed text-muted">{t.site.home.aboutText}</p>
        <Link to="/biz-haqimizda" className={moreLink}>
          {t.site.home.more}
        </Link>
      </Block>
      <Block title={t.site.home.servicesTitle} id="desktop-services">
        <DesktopServices role={undefined} />
        <p className="m-0 text-sm leading-snug text-muted">{t.categories.priceNote}</p>
      </Block>
      <RecentJobs large />
      <HomeStatsBlock large />
      <Block title={t.site.home.stepsTitle} id="desktop-steps">
        <ol className="m-0 grid list-none grid-cols-4 gap-8 p-0">
          {steps.map((text, index) => (
            <li key={text} className="flex flex-col gap-4">
              <span
                aria-hidden="true"
                className={`flex size-16 items-center justify-center rounded-full font-display text-2xl font-bold ${
                  index === steps.length - 1 ? 'bg-accent text-on-accent' : 'bg-brand text-on-brand'
                }`}
              >
                {index + 1}
              </span>
              <span className="text-[17px] leading-relaxed font-medium">{text}</span>
            </li>
          ))}
        </ol>
        <Link to="/qanday-ishlaydi" className={moreLink}>
          {t.site.home.more}
        </Link>
      </Block>
      <DistrictsBlock large />
      <div className="grid grid-cols-3 gap-6">
        <InfoCard
          title={t.site.home.mastersTitle}
          text={t.site.home.mastersText}
          to="/ustalar-uchun"
          tone="plain"
        />
        <InfoCard
          title={t.site.home.orderTitle}
          text={t.site.home.orderText}
          to="/buyurtma-berish"
          tone="plain"
        />
        <InfoCard
          title={t.site.home.warrantyTitle}
          text={t.site.home.warrantyText}
          to="/kafolat"
          tone="brand"
        />
      </div>
      <HomeFaq large />
    </>
  );
}
