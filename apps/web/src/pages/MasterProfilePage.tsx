import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useMe } from '../auth/hooks';
import { categories, formatAmount } from '../catalog/categories';
import { homePlace, useDistricts, useRegions } from '../catalog/hooks';
import { CategoryIcon } from '../components/CategoryIcon';
import { MasterScreen } from '../components/CustomerScreen';
import { Chevron } from '../components/icons';
import { districtNames } from '../components/MasterSummary';
import { LoadError, Loading } from '../components/QueryState';
import { StarsView } from '../components/Stars';
import { useLanguage } from '../i18n/LanguageProvider';
import { oneDecimal } from '../master/format';
import { useMasterEarnings, useMasterProfile } from '../master/hooks';
import type { Earnings, Subscription } from '../master/types';
import { formatDayMonth, formatPhone, initialsOf } from '../orders/format';

const statusTones = {
  PENDING: 'bg-brand-tint text-brand-ink',
  APPROVED: 'bg-ok/15 text-ok',
  REJECTED: 'bg-error/12 text-error',
  SUSPENDED: 'bg-error/12 text-error',
};

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const SUBSCRIPTION_DAYS = 30;
const RING = 2 * Math.PI * 24;

function monthOf(time: number): string {
  return new Date(time + TASHKENT_OFFSET_MS).toISOString().slice(0, 7);
}

export function monthWork(earnings: Earnings, now: Date): number {
  const month = monthOf(now.getTime());
  return earnings.orders
    .filter((order) => order.confirmedAt !== null && monthOf(Date.parse(order.confirmedAt)) === month)
    .reduce((total, order) => total + order.workAmount, 0);
}

function Tile({
  label,
  children,
  tone = 'glass',
  wide = false,
}: {
  label: string;
  children: ReactNode;
  tone?: 'glass' | 'brand';
  wide?: boolean;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`rise box-border flex min-h-[112px] min-w-0 flex-col justify-between gap-2 rounded-[20px] p-3.5 ${wide ? 'order-last col-span-2' : ''} ${
        tone === 'brand'
          ? 'bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_92%,white)] to-[color-mix(in_srgb,var(--color-brand)_78%,black)] text-on-brand shadow-[0_18px_30px_-18px_var(--color-brand)]'
          : 'glass'
      }`}
    >
      <h2 id={id} className={`m-0 text-[13px] font-semibold ${tone === 'brand' ? 'opacity-80' : 'text-muted'}`}>
        {label}
      </h2>
      {children}
    </section>
  );
}

function SubscriptionTile({ subscription }: { subscription: Subscription }) {
  const { t } = useLanguage();
  const labels = t.master.card;
  const left = subscription.active ? Math.max(0, subscription.daysLeft) : 0;
  const share = Math.min(1, left / SUBSCRIPTION_DAYS);
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="glass rise box-border flex min-h-[112px] min-w-0 flex-col justify-between gap-2 rounded-[20px] p-3.5"
    >
      <h2 id={id} className="m-0 truncate text-[13px] font-semibold text-muted">
        {labels.subscription}
      </h2>
      <div className="flex min-w-0 items-center gap-2.5">
      <svg aria-hidden="true" width="44" height="44" viewBox="0 0 58 58" className="shrink-0">
        <circle cx="29" cy="29" r="24" fill="none" stroke="var(--color-line)" strokeWidth="6" />
        {share > 0 && (
          <circle
            cx="29"
            cy="29"
            r="24"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={RING}
            strokeDashoffset={RING * (1 - share)}
            transform="rotate(-90 29 29)"
          />
        )}
        <text
          x="29"
          y="34.5"
          textAnchor="middle"
          className="fill-ink font-display text-[18px] font-bold tabular-nums"
        >
          {left}
        </text>
      </svg>
      <div className="flex min-w-0 flex-col gap-0.5">
        {subscription.active && subscription.until ? (
          <>
            <p className="m-0 text-xs leading-tight text-muted">{labels.daysLeft}</p>
            <p className="m-0 text-xs leading-tight font-semibold text-brand-ink">
              {labels.until(formatDayMonth(subscription.until, t))}
            </p>
          </>
        ) : (
          <p className="m-0 text-xs leading-tight font-semibold text-error">{labels.ended}</p>
        )}
      </div>
      </div>
    </section>
  );
}

export default function MasterProfilePage() {
  const { language, t } = useLanguage();
  const me = useMe();
  const profile = useMasterProfile();
  const earnings = useMasterEarnings();
  const districts = useDistricts();
  const regions = useRegions();
  const user = me.data;
  const labels = t.master.card;
  const tradesId = useId();

  return (
    <MasterScreen title={t.master.nav.profile} headerLogout={false}>
      <h1 className="sr-only">{t.master.nav.profile}</h1>
      {user && (
        <section className="rise flex items-center gap-3 px-1">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_85%,white)] to-[color-mix(in_srgb,var(--color-brand)_75%,black)] font-display text-lg font-bold text-on-brand">
            {initialsOf(user.fullName)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="m-0 font-display text-xl leading-tight font-bold tracking-tight break-words">
              {user.fullName}
            </p>
            <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm whitespace-nowrap text-muted tabular-nums">{formatPhone(user.phone)}</span>
              {profile.data && (
                <span
                  className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${
                    statusTones[profile.data.status]
                  }`}
                >
                  {t.master.status[profile.data.status]}
                </span>
              )}
            </p>
          </div>
        </section>
      )}

      {profile.isPending ? (
        <Loading />
      ) : profile.isError ? (
        <LoadError error={profile.error} onRetry={() => profile.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Tile label={labels.rating}>
              {profile.data.rating.average === null || profile.data.rating.count === 0 ? (
                <p className="m-0 text-sm text-muted">{t.review.none}</p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <p className="m-0 font-display text-[34px] leading-none font-bold tracking-tight tabular-nums">
                    {oneDecimal(profile.data.rating.average, language)}
                  </p>
                  <p className="m-0 flex items-center gap-1.5">
                    <StarsView value={profile.data.rating.average} size={13} />
                    <span className="text-xs whitespace-nowrap text-muted">{t.review.count(String(profile.data.rating.count))}</span>
                  </p>
                </div>
              )}
            </Tile>
            <Tile label={labels.earnings} tone="brand" wide={!profile.data.subscription.enabled}>
              <Link to="/usta/daromad" className="flex flex-col gap-1 text-on-brand no-underline">
                <span className="font-display text-[22px] leading-none font-bold tracking-tight break-words tabular-nums min-[380px]:text-[26px]">
                  {earnings.data ? formatAmount(monthWork(earnings.data, new Date())) : '—'}
                </span>
                <span className="text-xs opacity-75">{labels.sum}</span>
              </Link>
            </Tile>
            {profile.data.subscription.enabled && <SubscriptionTile subscription={profile.data.subscription} />}
            <Tile label={labels.jobs}>
              <p className="m-0 font-display text-[34px] leading-none font-bold tracking-tight tabular-nums">
                {earnings.data ? earnings.data.orders.length : '—'}
              </p>
            </Tile>
          </div>

          <section
            aria-labelledby={tradesId}
            className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id={tradesId} className="m-0 text-base font-semibold">
                {labels.trades}
              </h2>
              <Link
                to="/usta/ariza"
                className="flex min-h-11 items-center text-sm font-semibold text-brand-ink no-underline"
              >
                {labels.edit}
              </Link>
            </div>
            {profile.data.categories.length > 0 ? (
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {categories
                  .filter((category) => profile.data.categories.includes(category.slug))
                  .map((category) => (
                    <li
                      key={category.slug}
                      className="box-border flex min-h-12 max-w-full items-center gap-2.5 rounded-[16px] bg-brand-tint/70 py-1.5 pr-4 pl-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className={`flex size-9 shrink-0 items-center justify-center rounded-[11px] ${
                          category.slug === 'elektr' ? 'bg-accent text-on-accent' : 'bg-brand text-on-brand'
                        }`}
                      >
                        <CategoryIcon slug={category.slug} size={18} />
                      </span>
                      <span className="min-w-0 text-[15px] leading-tight font-semibold">
                        {t.categories.titles[category.titleKey]}
                      </span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="m-0 text-sm text-muted">{t.master.area.noCategories}</p>
            )}
            {profile.data.districtIds.length > 0 && (
              <p className="m-0 text-sm text-muted">
                {districtNames(profile.data.districtIds, districts.data, t).split(', ').join(' · ')}
              </p>
            )}
            {profile.data.homeRegion && (
              <p className="m-0 text-sm text-muted">
                {`${labels.home}: ${homePlace(profile.data.homeRegion, profile.data.homeDistrict, regions.data, t.regions)}`}
              </p>
            )}
          </section>
        </>
      )}

      <nav aria-label={labels.settings} className="glass rise box-border flex flex-col rounded-[22px] py-1">
        <Link
          to="/usta/profil/sozlamalar"
          className="press flex min-h-14 items-center gap-3 px-4 text-base font-semibold text-ink no-underline"
        >
          <span className="min-w-0 flex-1">{labels.settings}</span>
          <span className="text-sm font-normal text-muted">{labels.settingsHint}</span>
          <Chevron className="text-brand-ink" />
        </Link>
        <Link
          to="/yordam"
          className="press flex min-h-14 items-center gap-3 border-t border-line px-4 text-base font-semibold text-ink no-underline"
        >
          <span className="min-w-0 flex-1">{t.help.link}</span>
          <Chevron className="text-brand-ink" />
        </Link>
      </nav>
    </MasterScreen>
  );
}
