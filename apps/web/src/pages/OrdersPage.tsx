import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { isServiceKey } from '../catalog/hooks';
import { priceText, shownPriceKind } from '../catalog/pricing';
import { CategoryIcon } from '../components/CategoryIcon';
import { CustomerScreen } from '../components/CustomerScreen';
import { LoadError, Loading } from '../components/QueryState';
import { StatusChip } from '../components/StatusChip';
import { WarrantyBadge } from '../components/Warranty';
import { useT } from '../i18n/LanguageProvider';
import { formatDate, visitLabel } from '../orders/format';
import { useOrders } from '../orders/hooks';

export default function OrdersPage() {
  const t = useT();
  const orders = useOrders();
  return (
    <CustomerScreen title={t.orders.title}>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.orders.title}
      </h1>
      {orders.isPending ? (
        <Loading />
      ) : orders.isError ? (
        <LoadError error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <section className="glass rise box-border flex flex-col items-center gap-3 rounded-[24px] px-5 py-8 text-center">
          <span className="flex size-16 items-center justify-center rounded-[20px] bg-brand-tint text-brand-ink">
            <svg
              viewBox="0 0 24 24"
              width="30"
              height="30"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="5" y="4" width="14" height="17" rx="2.5" />
              <path d="M9 9h6M9 13h6M9 17h3" />
            </svg>
          </span>
          <p className="m-0 font-display text-xl font-semibold">{t.orders.empty}</p>
          <p className="m-0 text-base leading-snug text-muted">{t.orders.emptyHint}</p>
          <Link
            to="/mijoz"
            className="press sheen relative mt-1 box-border flex h-12 w-full items-center justify-center overflow-hidden rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
          >
            {t.orders.emptyCta}
          </Link>
        </section>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {orders.data.map((order, index) => (
            <li key={order.id}>
              <Link
                to={`/mijoz/buyurtmalar/${order.id}`}
                style={{ '--i': index } as CSSProperties}
                className="glass press rise box-border flex gap-3 rounded-[22px] p-4 text-ink no-underline"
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
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{formatDate(order.createdAt, t)}</span>
                      <span>
                        <span className="sr-only">{`${t.orders.time}: `}</span>
                        {visitLabel(order, t, new Date())}
                      </span>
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
                        : priceText(
                            shownPriceKind(order.priceKind, order.quote?.status ?? null),
                            order.total,
                            t,
                          )}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </CustomerScreen>
  );
}
