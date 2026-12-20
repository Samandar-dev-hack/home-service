import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { serviceTitle } from '../admin/format';
import { useAdminOrders, type AdminOrderSummary, type OrderFilter } from '../admin/hooks';
import { priceText, shownPriceKind } from '../catalog/pricing';
import { useDistricts, type District } from '../catalog/hooks';
import { CategoryIcon } from '../components/CategoryIcon';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { LoadError, Loading } from '../components/QueryState';
import { StatusChip } from '../components/StatusChip';
import { UrgentBadge, WaitingBadge } from '../components/WaitingBadge';
import { WarrantyBadge } from '../components/Warranty';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';
import { districtName, formatDate, visitLabel } from '../orders/format';
import { orderStatuses } from '../orders/types';

const filters: OrderFilter[] = ['ALL', 'WAITING', ...orderStatuses];

function filterLabel(filter: OrderFilter, t: Dictionary): string {
  if (filter === 'ALL') {
    return t.admin.orders.all;
  }
  if (filter === 'WAITING') {
    return t.admin.orders.waiting;
  }
  return t.orders.status[filter];
}

function OrderRow({
  order,
  index,
  districts,
}: {
  order: AdminOrderSummary;
  index: number;
  districts: District[] | undefined;
}) {
  const t = useT();
  const place = districtName(order.districtId, districts, t);
  return (
    <Link
      to={`/admin/buyurtmalar/${order.id}`}
      style={{ '--i': index } as CSSProperties}
      className="glass press rise box-border flex gap-3 rounded-[20px] p-4 text-ink no-underline"
    >
      <span
        className={`hidden size-11 shrink-0 items-center justify-center rounded-[13px] sm:flex ${
          order.category === 'elektr' ? 'bg-accent text-on-accent' : 'bg-brand-tint text-brand-ink'
        }`}
      >
        <CategoryIcon slug={order.category} size={22} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex flex-wrap items-start justify-between gap-2">
          <span className="min-w-0 text-base leading-snug font-semibold">
            <span className="tabular-nums">№{order.id}</span> · {serviceTitle(order.serviceKey, t)}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <WaitingBadge order={order} />
            {order.urgent && <UrgentBadge />}
            {order.warrantyOf !== null && <WarrantyBadge />}
            <StatusChip status={order.status} />
          </span>
        </span>
        <span className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
          <span className="min-w-0">
            <span className="text-muted">{t.admin.orders.customer}: </span>
            {order.customer.fullName}
          </span>
          <span className="min-w-0">
            <span className="text-muted">{t.admin.orders.master}: </span>
            {order.master ? order.master.fullName : t.admin.orders.noMaster}
          </span>
        </span>
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {place && <span>{place}</span>}
            <span>
              <span className="sr-only">{`${t.orders.time}: `}</span>
              {visitLabel(order, t, new Date())}
            </span>
            <span>
              <span className="sr-only">{`${t.admin.orders.created}: `}</span>
              {formatDate(order.createdAt, t)}
            </span>
          </span>
          <span className="font-semibold text-ink tabular-nums">
            {order.warrantyOf !== null
              ? t.warranty.free
              : priceText(shownPriceKind(order.priceKind, order.quote?.status ?? null), order.total, t)}
          </span>
        </span>
      </span>
    </Link>
  );
}

export default function AdminOrdersPage() {
  const t = useT();
  const [filter, setFilter] = useState<OrderFilter>('ALL');
  const orders = useAdminOrders(filter);
  const districts = useDistricts();
  return (
    <AdminScreen title={t.admin.orders.title}>
      <BackLink to="/admin">{t.admin.back}</BackLink>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.admin.orders.title}
      </h1>
      <div role="group" aria-label={t.admin.filterLabel} className="flex flex-wrap gap-2">
        {filters.map((item) => {
          const on = item === filter;
          return (
            <button
              key={item}
              type="button"
              aria-pressed={on}
              onClick={() => setFilter(item)}
              className={`press box-border min-h-11 rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 ${
                on
                  ? 'border-brand bg-brand text-on-brand'
                  : item === 'WAITING'
                    ? 'border-error/40 bg-surface/75 text-error'
                    : 'border-line bg-surface/75 text-ink'
              }`}
            >
              {filterLabel(item, t)}
            </button>
          );
        })}
      </div>
      {orders.isPending ? (
        <Loading />
      ) : orders.isError ? (
        <LoadError error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <p className="m-0 text-base text-muted">{t.admin.orders.empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {orders.data.map((order, index) => (
            <li key={order.id}>
              <OrderRow order={order} index={index} districts={districts.data} />
            </li>
          ))}
        </ul>
      )}
    </AdminScreen>
  );
}
