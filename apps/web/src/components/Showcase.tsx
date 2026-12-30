import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api/client';
import { formatAmount, type CategorySlug } from '../catalog/categories';
import { isDistrictSlug, isServiceKey, useDistricts, useSubscriptionEnabled } from '../catalog/hooks';
import { useLanguage, useT } from '../i18n/LanguageProvider';
import { oneDecimal } from '../master/format';
import { formatDayMonth } from '../orders/format';
import { CategoryIcon } from './CategoryIcon';
import { Chevron } from './icons';
import { StarsView } from './Stars';

export type RecentJob = {
  serviceKey: string;
  category: CategorySlug;
  district: string;
  price: number;
  stars: number | null;
  confirmedAt: string;
};

export type HomeStats = { jobs: number; masters: number; rating: number | null; reviews: number };

export const STATS_MIN_JOBS = 10;

const FAQ_KEYS = ['prices', 'time', 'warranty', 'complaint'] as const;

export function useRecentJobs() {
  return useQuery({
    queryKey: ['recent-jobs'],
    staleTime: 5 * 60_000,
    queryFn: () => api<{ jobs: RecentJob[]; stats: HomeStats }>('/recent-jobs'),
  });
}

function Heading({ id, title, hint, large }: { id: string; title: string; hint?: string; large: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <h2
        id={id}
        className={`m-0 font-display font-bold tracking-tight ${
          large ? 'text-[44px] leading-tight' : 'text-[22px] leading-snug'
        }`}
      >
        {title}
      </h2>
      {hint && <p className={`m-0 leading-snug text-muted ${large ? 'text-lg' : 'text-sm'}`}>{hint}</p>}
    </div>
  );
}

export function RecentJobs({ large = false }: { large?: boolean }) {
  const t = useT();
  const recent = useRecentJobs();
  const jobs = recent.data?.jobs ?? [];
  if (jobs.length === 0) {
    return null;
  }
  const id = large ? 'showcase-jobs-desktop' : 'showcase-jobs';
  return (
    <section aria-labelledby={id} className={`flex flex-col ${large ? 'gap-6' : 'gap-3'}`}>
      <Heading id={id} title={t.showcase.jobsTitle} hint={t.showcase.jobsHint} large={large} />
      <ul
        aria-labelledby={id}
        className="-mx-5 m-0 flex snap-x snap-mandatory list-none gap-3 overflow-x-auto px-5 pb-2 lg:mx-0 lg:gap-5 lg:px-0"
      >
        {jobs.map((job, index) => (
          <li
            key={`${job.confirmedAt}-${index}`}
            data-job
            className="glass box-border flex w-[240px] shrink-0 snap-start flex-col gap-2.5 rounded-[22px] p-4 lg:w-[270px] lg:p-5"
          >
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`flex size-9 shrink-0 items-center justify-center rounded-[12px] ${
                  job.category === 'elektr' ? 'bg-accent text-on-accent' : 'bg-brand-tint text-brand-ink'
                }`}
              >
                <CategoryIcon slug={job.category} size={20} />
              </span>
              <span className="min-w-0 flex-1 text-[15px] leading-snug font-semibold">
                {isServiceKey(job.serviceKey) ? t.categories.services[job.serviceKey] : job.serviceKey}
              </span>
            </div>
            <p className="m-0 text-sm leading-snug text-muted">
              {isDistrictSlug(job.district) ? t.districts[job.district] : job.district} ·{' '}
              {formatDayMonth(job.confirmedAt, t)}
            </p>
            <p className="m-0 mt-auto font-display text-lg leading-tight font-bold tabular-nums">
              {t.showcase.jobPrice(formatAmount(job.price))}
            </p>
            {job.stars !== null && <StarsView value={job.stars} size={16} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeStatsBlock({ large = false }: { large?: boolean }) {
  const { language, t } = useLanguage();
  const recent = useRecentJobs();
  const stats = recent.data?.stats;
  if (!stats || stats.jobs < STATS_MIN_JOBS) {
    return null;
  }
  const items = [
    { value: formatAmount(stats.jobs), label: t.showcase.statJobs },
    { value: formatAmount(stats.masters), label: t.showcase.statMasters },
    ...(stats.rating === null
      ? []
      : [{ value: `${oneDecimal(stats.rating, language)} ★`, label: t.showcase.statRating(stats.reviews) }]),
  ];
  return (
    <ul
      aria-label={t.showcase.statsLabel}
      className={`m-0 grid list-none p-0 ${items.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} ${
        large ? 'gap-6' : 'gap-2'
      }`}
    >
      {items.map((item) => (
        <li
          key={item.label}
          className={`glass box-border flex flex-col gap-1 rounded-[22px] ${large ? 'p-8' : 'p-3'}`}
        >
          <span
            className={`font-display font-bold tracking-tight text-brand tabular-nums ${
              large ? 'text-[44px] leading-none' : 'text-[24px] leading-none'
            }`}
          >
            {item.value}
          </span>
          <span className={`leading-snug text-muted ${large ? 'text-base' : 'text-xs'}`}>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function DistrictsBlock({ large = false }: { large?: boolean }) {
  const t = useT();
  const districts = useDistricts();
  const slugs = (districts.data ?? []).map((district) => district.slug).filter(isDistrictSlug);
  if (slugs.length === 0) {
    return null;
  }
  const id = large ? 'showcase-districts-desktop' : 'showcase-districts';
  return (
    <section aria-labelledby={id} className={`flex flex-col ${large ? 'gap-6' : 'gap-3'}`}>
      <Heading id={id} title={t.showcase.districtsTitle} hint={t.showcase.districtsHint} large={large} />
      <ul aria-labelledby={id} className="m-0 flex list-none flex-wrap gap-2 p-0">
        {slugs.map((slug) => (
          <li
            key={slug}
            className={`flex items-center rounded-full bg-brand-tint font-semibold text-brand-ink ${
              large ? 'h-11 px-5 text-base' : 'h-9 px-3.5 text-sm'
            }`}
          >
            {t.districts[slug]}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeFaq({ large = false }: { large?: boolean }) {
  const t = useT();
  const id = large ? 'showcase-faq-desktop' : 'showcase-faq';
  return (
    <section aria-labelledby={id} className={`flex flex-col ${large ? 'gap-6' : 'gap-3'}`}>
      <Heading id={id} title={t.showcase.faqTitle} large={large} />
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {FAQ_KEYS.map((key) => (
          <li key={key}>
            <details className="glass group box-border rounded-[18px]">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 text-base leading-snug font-semibold [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{t.help.faq[key].question}</span>
                <Chevron className="shrink-0 rotate-90 text-muted transition-transform group-open:-rotate-90" />
              </summary>
              <p className="m-0 px-4 pb-4 text-[15px] leading-relaxed text-muted">{t.help.faq[key].answer}</p>
            </details>
          </li>
        ))}
      </ul>
      <Link to="/yordam" className="self-start text-base font-semibold text-brand-ink">
        {t.showcase.faqMore}
      </Link>
    </section>
  );
}

export function MastersCta() {
  const t = useT();
  const paid = useSubscriptionEnabled();
  return (
    <section
      aria-labelledby="showcase-masters"
      className="box-border flex flex-col gap-3 rounded-[22px] bg-brand p-5 text-on-brand"
    >
      <h2 id="showcase-masters" className="m-0 font-display text-[20px] leading-snug font-bold">
        {t.showcase.mastersTitle}
      </h2>
      <p className="m-0 text-[15px] leading-relaxed text-on-brand/90">{paid ? t.showcase.mastersText : t.showcase.mastersTextFree}</p>
      <Link to="/ustalar-uchun" className="self-start text-base font-semibold text-on-brand">
        {t.showcase.mastersCta}
      </Link>
    </section>
  );
}
