import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { serviceTitle } from '../admin/format';
import {
  isWaitingLong,
  orderGroups,
  useAdminOrders,
  type AdminOrderSummary,
  type OrderGroup,
} from '../admin/hooks';
import { priceText, shownPriceKind } from '../catalog/pricing';
import { useDistricts, type District } from '../catalog/hooks';
import { CategoryIcon } from '../components/CategoryIcon';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { FilterTabs } from '../components/FilterTabs';
import { LoadError, Loading } from '../components/QueryState';
import { StatusChip } from '../components/StatusChip';
import { UrgentBadge, WaitingBadge } from '../components/WaitingBadge';
import { WarrantyBadge } from '../components/Warranty';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';
import { districtName, formatDate, visitLabel } from '../orders/format';

type Tab = OrderGroup | 'all';

const tabs: Tab[] = [...orderGroups, 'all'];

const columns =
  'lg:grid-cols-[72px_minmax(0,2.6fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_120px_160px]';

function tabLabel(tab: Tab, t: Dictionary): string {
  if (tab === 'all') {
    return t.admin.orders.all;
  }
  if (tab === 'waiting') {
    return t.admin.orders.waiting;
  }
  return t.admin.orders.groups[tab];
}

function priceOf(order: AdminOrderSummary, t: Dictionary): string {
  return order.warrantyOf !== null
    ? t.warranty.free
    : priceText(shownPriceKind(order.priceKind, order.quote?.status ?? null), order.total, t);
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
  const waiting = isWaitingLong(order);
  return (
    <Link
      to={`/admin/buyurtmalar/${order.id}`}
      style={{ '--i': index } as CSSProperties}
      className={`press rise box-border flex text-ink no-underline max-lg:glass max-lg:rounded-[20px] max-lg:p-4 lg:transition-colors lg:hover:bg-brand-tint/50 ${
        waiting ? 'lg:bg-error/5' : ''
      }`}
    >
      <span className="flex min-w-0 flex-1 gap-3 lg:hidden">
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
            <span className="font-semibold text-ink tabular-nums">{priceOf(order, t)}</span>
          </span>
        </span>
      </span>
      <span className={`hidden min-w-0 flex-1 items-center gap-4 px-6 py-3.5 text-[15px] lg:grid ${columns}`}>
        <span className="font-semibold text-muted tabular-nums">№{order.id}</span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate font-semibold">{serviceTitle(order.serviceKey, t)}</span>
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[13px] text-muted">
              {t.categories.titles[order.category]} · {order.customer.fullName}
            </span>
            {order.urgent && <UrgentBadge />}
            {order.warrantyOf !== null && <WarrantyBadge />}
          </span>
        </span>
        <span className="truncate">{place}</span>
        <span className="flex min-w-0 flex-col gap-0.5 text-muted">
          <span className="truncate">{visitLabel(order, t, new Date())}</span>
          <span className="truncate text-[13px]">{formatDate(order.createdAt, t)}</span>
        </span>
        <span className={`truncate ${order.master ? 'font-medium' : 'text-muted'}`}>
          {order.master ? order.master.fullName : t.admin.orders.noMaster}
        </span>
        <span className="text-right font-semibold tabular-nums">{priceOf(order, t)}</span>
        <span className="flex flex-wrap items-center gap-1.5">
          {waiting ? <WaitingBadge order={order} /> : <StatusChip status={order.status} />}
        </span>
      </span>
    </Link>
  );
}

export default function AdminOrdersPage() {
  const t = useT();
  const [tab, setTab] = useState<Tab>('all');
  const orders = useAdminOrders(tab);
  const districts = useDistricts();
  const counts = orders.data?.counts;
  const head = t.admin.orders.columns;
  return (
    <AdminScreen title={t.admin.orders.title}>
      <div className="lg:hidden">
        <BackLink to="/admin">{t.admin.back}</BackLink>
      </div>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight lg:text-[32px]">
        {t.admin.orders.title}
      </h1>
      <FilterTabs
        label={t.admin.filterLabel}
        value={tab}
        onChange={setTab}
        items={tabs.map((key) => ({
          key,
          label: tabLabel(key, t),
          count: counts?.[key],
          danger: key === 'waiting',
        }))}
      />
      {orders.isPending ? (
        <Loading />
      ) : orders.isError ? (
        <LoadError error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.orders.length === 0 ? (
        <p className="m-0 text-base text-muted">{t.admin.orders.empty}</p>
      ) : (
        <div className="lg:glass lg:overflow-hidden lg:rounded-[22px]">
          <div
            aria-hidden="true"
            className={`hidden gap-4 border-b border-line px-6 py-3.5 text-[13px] font-semibold text-muted lg:grid ${columns}`}
          >
            <span>№</span>
            <span>{head.service}</span>
            <span>{head.district}</span>
            <span>{head.time}</span>
            <span>{head.master}</span>
            <span className="text-right">{head.price}</span>
            <span>{head.status}</span>
          </div>
          <ul className="m-0 flex list-none flex-col gap-3 p-0 lg:gap-0">
            {orders.data.orders.map((order, index) => (
              <li key={order.id} className="lg:border-b lg:border-line/70 lg:last:border-b-0">
                <OrderRow order={order} index={index} districts={districts.data} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </AdminScreen>
  );
}
