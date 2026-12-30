import { useId, type CSSProperties } from 'react';
import { useSubscriptionEnabled } from '../catalog/hooks';
import { Link } from 'react-router';
import { serviceTitle } from '../admin/format';
import { formatAmount } from '../catalog/categories';
import { MasterScreen } from '../components/CustomerScreen';
import { LoadError, Loading } from '../components/QueryState';
import { SubscriptionNotice } from '../components/SubscriptionNotice';
import { useT } from '../i18n/LanguageProvider';
import { useMasterEarnings, useMasterProfile } from '../master/hooks';
import { formatDate } from '../orders/format';

export default function MasterEarningsPage() {
  const t = useT();
  const earnings = useMasterEarnings();
  const subscription = useMasterProfile().data?.subscription;
  const paid = useSubscriptionEnabled();
  const ordersId = useId();
  return (
    <MasterScreen title={t.earnings.title}>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
          {t.earnings.title}
        </h1>
        <p className="m-0 text-base leading-snug text-muted">{paid ? t.earnings.hint : t.earnings.hintFree}</p>
      </div>
      <SubscriptionNotice subscription={subscription} />
      {earnings.isPending ? (
        <Loading />
      ) : earnings.isError ? (
        <LoadError error={earnings.error} onRetry={() => earnings.refetch()} />
      ) : (
        <>
          <div className="glass box-border flex flex-col gap-1 rounded-[18px] p-3.5">
            <span className="text-sm text-muted">{t.earnings.work}</span>
            <span className="font-display text-lg leading-tight font-bold text-ok tabular-nums">
              {t.categories.price.fixed(formatAmount(earnings.data.totals.work))}
            </span>
          </div>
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
                      <span className="min-w-0 text-base leading-snug font-semibold">
                        {t.orders.number(String(order.id))}
                        <span className="block text-sm font-normal text-muted">
                          {serviceTitle(order.serviceKey, t)}
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted tabular-nums">
                        {order.confirmedAt && <span>{formatDate(order.confirmedAt, t)}</span>}
                        {order.materialsAmount !== null && (
                          <span>{t.earnings.materialsLine(formatAmount(order.materialsAmount))}</span>
                        )}
                      </span>
                      <span className="font-display text-lg font-bold text-ok tabular-nums">
                        {t.earnings.workLine(formatAmount(order.workAmount))}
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
