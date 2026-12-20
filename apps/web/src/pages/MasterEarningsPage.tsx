import { useId, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { serviceTitle } from '../admin/format';
import { formatAmount } from '../catalog/categories';
import { MasterScreen } from '../components/CustomerScreen';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { useMasterEarnings } from '../master/hooks';
import type { Earnings } from '../master/types';
import { formatDate } from '../orders/format';

function Totals({ totals }: { totals: Earnings['totals'] }) {
  const t = useT();
  const items = [
    { label: t.earnings.work, value: totals.work, tone: 'text-ink' },
    { label: t.earnings.fees, value: totals.fees, tone: 'text-ink' },
    { label: t.earnings.net, value: totals.net, tone: 'text-ok' },
    {
      label: t.earnings.unpaid,
      value: totals.unpaidFees,
      tone: totals.unpaidFees > 0 ? 'text-error' : 'text-ink',
    },
  ];
  return (
    <ul aria-label={t.earnings.totals} className="m-0 grid list-none grid-cols-2 gap-3 p-0">
      {items.map((item) => (
        <li key={item.label} className="glass box-border flex flex-col gap-1 rounded-[18px] p-3.5">
          <span className="text-sm text-muted">{item.label}</span>
          <span className={`font-display text-lg leading-tight font-bold tabular-nums ${item.tone}`}>
            {t.categories.price.fixed(formatAmount(item.value))}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function MasterEarningsPage() {
  const t = useT();
  const earnings = useMasterEarnings();
  const ordersId = useId();
  return (
    <MasterScreen title={t.earnings.title}>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
          {t.earnings.title}
        </h1>
        <p className="m-0 text-base leading-snug text-muted">{t.earnings.hint}</p>
      </div>
      {earnings.isPending ? (
        <Loading />
      ) : earnings.isError ? (
        <LoadError error={earnings.error} onRetry={() => earnings.refetch()} />
      ) : (
        <>
          <Totals totals={earnings.data.totals} />
          {earnings.data.orders.length === 0 ? (
            <p className="m-0 text-base text-muted">{t.earnings.empty}</p>
          ) : (
            <section className="flex flex-col gap-3">
              <h2 id={ordersId} className="m-0 text-base font-semibold">
                {t.earnings.ordersTitle}
              </h2>
              <ul aria-labelledby={ordersId} className="m-0 flex list-none flex-col gap-3 p-0">
                {earnings.data.orders.map((order, index) => (
                  <li key={order.id}>
                    <Link
                      to={`/usta/buyurtmalar/${order.id}`}
                      style={{ '--i': index } as CSSProperties}
                      className="glass press rise box-border flex flex-col gap-1.5 rounded-[20px] p-4 text-ink no-underline"
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0 text-base leading-snug font-semibold">
                          {t.orders.number(String(order.id))}
                          <span className="block text-sm font-normal text-muted">
                            {serviceTitle(order.serviceKey, t)}
                          </span>
                        </span>
                        <span
                          className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold ${
                            order.feePaid ? 'bg-ok/15 text-ok' : 'bg-error/10 text-error'
                          }`}
                        >
                          {order.feePaid ? t.earnings.paid : t.earnings.notPaid}
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted tabular-nums">
                        {order.confirmedAt && <span>{formatDate(order.confirmedAt, t)}</span>}
                        <span>{t.earnings.workLine(formatAmount(order.workAmount))}</span>
                        <span>{t.earnings.feeLine(formatAmount(order.platformFee))}</span>
                        {order.materialsAmount !== null && (
                          <span>{t.earnings.materialsLine(formatAmount(order.materialsAmount))}</span>
                        )}
                      </span>
                      <span className="font-display text-lg font-bold text-ok tabular-nums">
                        {t.earnings.netLine(formatAmount(order.net))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </MasterScreen>
  );
}
