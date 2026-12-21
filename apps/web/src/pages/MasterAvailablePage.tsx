import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router';
import { isServiceKey, useDistricts } from '../catalog/hooks';
import { priceText } from '../catalog/pricing';
import { CategoryIcon } from '../components/CategoryIcon';
import { MasterScreen, useCardList } from '../components/CustomerScreen';
import { DebtNotice, debtLevel } from '../components/DebtNotice';
import { CheckIcon, PinIcon } from '../components/icons';
import { LoadError, Loading } from '../components/QueryState';
import { useLanguage, useT } from '../i18n/LanguageProvider';
import { formatKm } from '../master/format';
import { isApiCode, MASTER_PROFILE_KEY, useAvailableOrders, useMasterDebt } from '../master/hooks';
import { useMasterLocation } from '../master/location';
import { districtName, visitLabel } from '../orders/format';

export type MasterNotice = { notice?: 'taken' | 'released' | 'debt' } | null;

function LocationLine() {
  const t = useT();
  const { supported, status, locate } = useMasterLocation();
  if (!supported) {
    return null;
  }
  const text =
    status === 'busy'
      ? t.master.available.locating
      : status === 'found'
        ? t.master.available.located
        : status === 'denied'
          ? t.master.available.geoDenied
          : status === 'failed'
            ? t.master.available.geoFailed
            : '';
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p
        role="status"
        className={`m-0 flex min-h-6 items-center gap-1.5 text-sm leading-snug ${
          status === 'denied' || status === 'failed' ? 'font-medium text-error' : 'text-muted'
        }`}
      >
        {text && <PinIcon size={16} className={status === 'busy' ? 'motion-safe:animate-pulse' : ''} />}
        {text}
      </p>
      {(status === 'found' || status === 'failed') && (
        <button
          type="button"
          onClick={locate}
          className="min-h-11 border-0 bg-transparent px-0 font-sans text-sm font-semibold text-brand-ink underline underline-offset-4"
        >
          {t.master.available.relocate}
        </button>
      )}
    </div>
  );
}

export default function MasterAvailablePage() {
  const t = useT();
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const location = useMasterLocation();
  const orders = useAvailableOrders(location.position);
  const districts = useDistricts();
  const notice = (useLocation().state as MasterNotice)?.notice;
  const { supported, status, locate } = location;
  const notApproved = isApiCode(orders.error, 'MASTER_NOT_APPROVED');
  const cardList = useCardList();
  const debt = useMasterDebt();
  const paused = debtLevel(debt.data) === 'blocked';

  useEffect(() => {
    if (supported && status === 'idle') {
      locate();
    }
  }, [supported, status, locate]);

  useEffect(() => {
    if (notApproved) {
      void queryClient.invalidateQueries({ queryKey: MASTER_PROFILE_KEY });
    }
  }, [notApproved, queryClient]);

  return (
    <MasterScreen title={t.master.available.title} list>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.master.available.title}
      </h1>
      <div role="status">
        {notice && (
          <p
            className={`pop m-0 flex items-start gap-2 rounded-[18px] p-3.5 text-base leading-snug font-semibold ${
              notice === 'released' ? 'bg-ok/12 text-ok' : 'bg-error/10 text-error'
            }`}
          >
            {notice === 'released' && <CheckIcon size={18} />}
            {notice === 'taken'
              ? t.errors.ORDER_TAKEN
              : notice === 'debt'
                ? t.errors.DEBT_LIMIT_REACHED
                : t.master.order.released}
          </p>
        )}
      </div>
      <DebtNotice debt={debt.data} />
      <LocationLine />
      {orders.isPending ? (
        <Loading />
      ) : orders.isError && !orders.data ? (
        <LoadError error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <section className="glass rise box-border flex flex-col items-center gap-2 rounded-[24px] px-5 py-8 text-center">
          <p className="m-0 font-display text-xl font-semibold">
            {paused ? t.debt.paused : t.master.available.empty}
          </p>
          <p className="m-0 text-base leading-snug text-muted">
            {paused ? t.debt.pausedHint : t.master.available.emptyHint}
          </p>
        </section>
      ) : (
        <ul className={cardList}>
          {orders.data.map((order, index) => {
            const place = districtName(order.districtId, districts.data, t);
            return (
              <li key={order.id}>
                <Link
                  to={`/usta/yangi/${order.id}`}
                  style={{ '--i': index } as CSSProperties}
                  className={`glass press rise box-border flex h-full gap-3 rounded-[22px] p-4 text-ink no-underline ${
                    order.urgent ? 'ring-2 ring-error/60' : ''
                  }`}
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-[13px] ${
                      order.category === 'elektr'
                        ? 'bg-accent text-on-accent'
                        : 'bg-brand-tint text-brand-ink'
                    }`}
                  >
                    <CategoryIcon slug={order.category} size={22} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0 text-base leading-snug font-semibold">
                        {isServiceKey(order.serviceKey)
                          ? t.categories.services[order.serviceKey]
                          : order.serviceKey}
                      </span>
                      {order.urgent && (
                        <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-[#dc2626] px-3 text-[13px] font-semibold text-white">
                          {t.orders.urgent}
                        </span>
                      )}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                      {place && <span>{place}</span>}
                      {order.distanceKm !== null && (
                        <span className="rounded-full bg-brand-tint px-2 py-0.5 font-semibold text-brand-ink tabular-nums">
                          {t.master.available.distance(formatKm(order.distanceKm, language))}
                        </span>
                      )}
                      <span>{visitLabel(order, t, new Date())}</span>
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {priceText(order.priceKind, order.total, t)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </MasterScreen>
  );
}
