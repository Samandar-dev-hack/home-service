import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { AdminMaster } from '../admin/hooks';
import type { MasterStatus } from '../auth/types';
import { useDistricts, type District } from '../catalog/hooks';
import { Screen } from '../components/CustomerScreen';
import { PersonPlusIcon, SearchIcon } from '../components/icons';
import { categoryNames, districtNames } from '../components/MasterSummary';
import { PersonPhone } from '../components/PersonPhone';
import { LoadError, Loading } from '../components/QueryState';
import { useLanguage, useT } from '../i18n/LanguageProvider';
import { oneDecimal } from '../master/format';
import { formatDay, formatDayMonth, formatPhone } from '../orders/format';
import { masterStatuses, useMasters, type MasterFilter } from './hooks';
import { TABLE, useMediaQuery } from './media';
import { MasterStatusChip } from './parts';

const SEARCH_DELAY_MS = 350;
const SHOWN_DISTRICTS = 2;

function filterOf(value: string | null): MasterFilter {
  return masterStatuses.includes(value as MasterStatus) ? (value as MasterStatus) : 'ALL';
}

function Rating({ master, compact = false }: { master: AdminMaster; compact?: boolean }) {
  const { language, t } = useLanguage();
  const { average, count } = master.rating;
  if (average === null || count === 0) {
    return compact ? (
      <>
        <span aria-hidden="true" className="text-muted">
          —
        </span>
        <span className="sr-only">{t.review.none}</span>
      </>
    ) : (
      <span className="text-muted">{t.review.none}</span>
    );
  }
  return (
    <span className="whitespace-nowrap tabular-nums">
      {t.panel.masters.ratingValue(oneDecimal(average, language), String(count))}
    </span>
  );
}

function Districts({ master, districts }: { master: AdminMaster; districts: District[] | undefined }) {
  const t = useT();
  const shown = districtNames(master.districtIds.slice(0, SHOWN_DISTRICTS), districts, t);
  const rest = master.districtIds.slice(SHOWN_DISTRICTS);
  const restNames = districtNames(rest, districts, t);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <span>{shown}</span>
      {rest.length > 0 && restNames && (
        <>
          <span
            aria-hidden="true"
            title={restNames}
            className="rounded-full bg-brand-tint px-2 py-0.5 text-[13px] font-semibold text-brand-ink"
          >
            {t.panel.masters.more(String(rest.length))}
          </span>
          <span className="sr-only">{`, ${restNames}`}</span>
        </>
      )}
    </span>
  );
}

function Verified({ master }: { master: AdminMaster }) {
  const t = useT();
  return master.verifiedAt ? (
    <span className="whitespace-nowrap tabular-nums">{formatDay(master.verifiedAt, t)}</span>
  ) : (
    <span className="font-medium text-error">{t.panel.masters.notVerified}</span>
  );
}

function SubscriptionState({ master }: { master: AdminMaster }) {
  const t = useT();
  const { active, until } = master.subscription;
  return active && until ? (
    <span className="whitespace-nowrap tabular-nums">{formatDayMonth(until, t)}</span>
  ) : (
    <span className="font-medium text-error">{t.subscription.none}</span>
  );
}

const headCell =
  'px-2 py-3 text-left text-[13px] leading-tight font-semibold text-muted first:pl-5 last:pr-5';
const cell = 'px-2 py-2.5 align-middle text-[15px] leading-snug first:pl-5 last:pr-5';

function MastersTable({ masters, districts }: { masters: AdminMaster[]; districts: District[] | undefined }) {
  const t = useT();
  const labels = t.panel.masters;
  return (
    <div
      role="region"
      aria-label={labels.caption}
      tabIndex={0}
      className="glass box-border overflow-x-auto rounded-[22px]"
    >
      <table className="w-full min-w-[900px] border-collapse">
        <caption className="sr-only">{labels.caption}</caption>
        <thead>
          <tr className="border-b border-line">
            {[
              labels.name,
              labels.phone,
              labels.categories,
              labels.districts,
              labels.status,
              labels.rating,
              labels.activeOrders,
              t.subscription.column,
              labels.verified,
            ].map((label) => (
              <th key={label} scope="col" className={headCell}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {masters.map((master) => (
            <tr
              key={master.userId}
              className="relative border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-brand-tint/50"
            >
              <th scope="row" className={`${cell} text-left font-semibold`}>
                <Link
                  to={`/admin/ustalar/${master.userId}`}
                  className="flex min-h-11 items-center text-ink no-underline after:absolute after:inset-0"
                >
                  {master.fullName}
                </Link>
              </th>
              <td className={`${cell} relative z-[1] whitespace-nowrap`}>
                <a
                  href={`tel:${master.phone}`}
                  className="inline-flex min-h-11 items-center font-semibold text-brand-ink tabular-nums no-underline"
                >
                  {formatPhone(master.phone)}
                </a>
              </td>
              <td className={cell}>{categoryNames(master.categories, t)}</td>
              <td className={cell}>
                <Districts master={master} districts={districts} />
              </td>
              <td className={cell}>
                <MasterStatusChip status={master.status} />
              </td>
              <td className={cell}>
                <Rating master={master} compact />
              </td>
              <td className={`${cell} tabular-nums`}>{master.activeOrders}</td>
              <td className={cell}>
                <SubscriptionState master={master} />
              </td>
              <td className={cell}>
                <Verified master={master} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MasterCard({ master, districts }: { master: AdminMaster; districts: District[] | undefined }) {
  const t = useT();
  const id = useId();
  const labels = t.panel.masters;
  return (
    <article
      aria-labelledby={id}
      className="glass relative box-border flex flex-col gap-2 rounded-[22px] p-4 text-[15px] leading-snug"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={id} className="m-0 min-w-0 font-display text-lg leading-snug font-semibold">
          <Link
            to={`/admin/ustalar/${master.userId}`}
            className="text-ink no-underline after:absolute after:inset-0"
          >
            {master.fullName}
          </Link>
        </h2>
        <MasterStatusChip status={master.status} />
      </div>
      <div className="relative z-[1] self-start">
        <PersonPhone phone={master.phone} />
      </div>
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
        <dt className="text-muted">{labels.categories}</dt>
        <dd className="m-0">{categoryNames(master.categories, t)}</dd>
        <dt className="text-muted">{labels.districts}</dt>
        <dd className="m-0">
          <Districts master={master} districts={districts} />
        </dd>
        <dt className="text-muted">{labels.rating}</dt>
        <dd className="m-0">
          <Rating master={master} />
        </dd>
        <dt className="text-muted">{labels.activeOrders}</dt>
        <dd className="m-0 tabular-nums">{master.activeOrders}</dd>
        <dt className="text-muted">{t.subscription.column}</dt>
        <dd className="m-0">
          <SubscriptionState master={master} />
        </dd>
        <dt className="text-muted">{labels.verified}</dt>
        <dd className="m-0">
          <Verified master={master} />
        </dd>
      </dl>
    </article>
  );
}

export function MastersPage() {
  const t = useT();
  const ids = useId();
  const [params, setParams] = useSearchParams();
  const status = filterOf(params.get('status'));
  const q = (params.get('q') ?? '').trim();
  const [text, setText] = useState(q);
  const applied = useRef(q);
  const masters = useMasters(status, q);
  const districts = useDistricts();
  const table = useMediaQuery(TABLE);
  const labels = t.panel.masters;

  const open = (nextStatus: MasterFilter, nextQ: string) => {
    applied.current = nextQ;
    const next = new URLSearchParams();
    if (nextStatus !== 'ALL') {
      next.set('status', nextStatus);
    }
    if (nextQ) {
      next.set('q', nextQ);
    }
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (q !== applied.current) {
      applied.current = q;
      setText(q);
    }
  }, [q]);

  useEffect(() => {
    const wanted = text.trim();
    if (wanted === applied.current) {
      return;
    }
    const timer = window.setTimeout(() => open(status, wanted), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, status]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    open(status, text.trim());
  };

  const filters: MasterFilter[] = ['ALL', ...masterStatuses];

  return (
    <Screen title={t.panel.nav.masters} wide>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-display text-[30px] leading-tight font-bold tracking-tight">
          {t.panel.nav.masters}
        </h1>
        <Link
          to="/admin/ustalar/yangi"
          className="press sheen relative box-border flex h-12 items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
        >
          <PersonPlusIcon />
          {t.panel.nav.newMaster}
        </Link>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <form role="search" onSubmit={search} className="flex min-w-0 flex-col gap-1.5 lg:w-[340px]">
          <label htmlFor={`${ids}-q`} className="text-sm font-semibold text-muted">
            {labels.search}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted">
              <SearchIcon />
            </span>
            <input
              id={`${ids}-q`}
              type="search"
              value={text}
              onChange={(event) => setText(event.target.value)}
              autoComplete="off"
              maxLength={50}
              enterKeyHint="search"
              className="box-border h-12 w-full rounded-[14px] border border-line-strong bg-surface pr-4 pl-11 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
            />
          </div>
        </form>
        <div role="group" aria-label={t.admin.filterLabel} className="flex flex-wrap gap-2">
          {filters.map((filter) => {
            const on = filter === status;
            return (
              <button
                key={filter}
                type="button"
                aria-pressed={on}
                onClick={() => open(filter, text.trim())}
                className={`press box-border min-h-11 rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 ${
                  on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface/75 text-ink'
                }`}
              >
                {filter === 'ALL' ? labels.all : t.master.status[filter]}
              </button>
            );
          })}
        </div>
      </div>

      {masters.isPending ? (
        <Loading />
      ) : masters.isError ? (
        <LoadError error={masters.error} onRetry={() => masters.refetch()} />
      ) : (
        <>
          <p role="status" className="m-0 text-sm font-semibold text-muted">
            {masters.data.length === 0
              ? q
                ? labels.emptySearch
                : labels.empty
              : labels.count(String(masters.data.length))}
          </p>
          {masters.data.length > 0 &&
            (table ? (
              <MastersTable masters={masters.data} districts={districts.data} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {masters.data.map((master) => (
                  <MasterCard key={master.userId} master={master} districts={districts.data} />
                ))}
              </div>
            ))}
        </>
      )}
    </Screen>
  );
}
