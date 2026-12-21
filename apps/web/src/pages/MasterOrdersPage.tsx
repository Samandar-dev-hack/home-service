import type { CSSProperties } from 'react';
import { Link, useLocation } from 'react-router';
import { isServiceKey, useDistricts } from '../catalog/hooks';
import { formatAmount } from '../catalog/categories';
import { CategoryIcon } from '../components/CategoryIcon';
import { CheckIcon } from '../components/icons';
import { MasterScreen, useCardList } from '../components/CustomerScreen';
import { LoadError, Loading } from '../components/QueryState';
import { StatusChip } from '../components/StatusChip';
import { WarrantyBadge } from '../components/Warranty';
import { useT } from '../i18n/LanguageProvider';
import { useMasterOrders } from '../master/hooks';
import { districtName, formatDate, visitLabel } from '../orders/format';

export type OrdersNotice = { declined?: boolean } | null;

export default function MasterOrdersPage() {
  const t = useT();
  const orders = useMasterOrders();
  const districts = useDistricts();
  const declined = (useLocation().state as OrdersNotice)?.declined;
  const cardList = useCardList();
  return (
    <MasterScreen title={t.master.orders.title} list>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.master.orders.title}
      </h1>
      <div role="status" className="empty:hidden">
        {declined && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {t.master.order.declined}
          </p>
        )}
      </div>
      {orders.isPending ? (
        <Loading />
      ) : orders.isError ? (
        <LoadError error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <section className="glass rise box-border flex flex-col items-center gap-3 rounded-[24px] px-5 py-8 text-center">
          <p className="m-0 font-display text-xl font-semibold">{t.master.orders.empty}</p>
          <p className="m-0 text-base leading-snug text-muted">{t.master.orders.emptyHint}</p>
          <Link
            to="/usta"
            className="press sheen relative mt-1 box-border flex h-12 w-full items-center justify-center overflow-hidden rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
          >
            {t.master.orders.emptyCta}
          </Link>
        </section>
      ) : (
        <ul className={cardList}>
          {orders.data.map((order, index) => (
            <li key={order.id}>
              <Link
                to={`/usta/buyurtmalar/${order.id}`}
                style={{ '--i': index } as CSSProperties}
                className={`glass press rise box-border flex h-full gap-3 rounded-[22px] p-4 text-ink no-underline ${
                  order.status === 'ASSIGNED' ? 'ring-2 ring-accent' : ''
                }`}
              >
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-[13px] ${
                    order.category === 'elektr' ? 'bg-accent text-on-accent' : 'bg-brand-tint text-brand-ink'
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
                    <StatusChip status={order.status} />
                  </span>
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted">
                    <span className="flex flex-wrap items-center gap-2">
                      {districtName(order.districtId, districts.data, t)}
                      <span>{formatDate(order.createdAt, t)}</span>
                      <span>
                        <span className="sr-only">{`${t.orders.time}: `}</span>
                        {visitLabel(order, t, new Date())}
                      </span>
                      {order.status === 'ASSIGNED' && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                          {t.master.order.assigned}
                        </span>
                      )}
                      {order.urgent && (
                        <span className="rounded-full bg-error/10 px-2 py-0.5 text-xs font-semibold text-error">
                          {t.orders.urgent}
                        </span>
                      )}
                      {order.warrantyOf !== null && <WarrantyBadge />}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {order.warrantyOf !== null
                        ? t.warranty.free
                        : t.categories.price.fixed(formatAmount(order.total))}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </MasterScreen>
  );
}
