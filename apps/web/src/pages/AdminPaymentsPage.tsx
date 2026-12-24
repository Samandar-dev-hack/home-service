import { Link } from 'react-router';
import { useSubscriptionPayments } from '../admin/hooks';
import { formatAmount } from '../catalog/categories';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { PersonPhone } from '../components/PersonPhone';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { formatDate, formatDay } from '../orders/format';

const headCell =
  'px-2 py-3 text-left text-[13px] leading-tight font-semibold text-muted first:pl-5 last:pr-5';
const cell = 'px-2 py-2.5 align-middle text-[15px] leading-snug first:pl-5 last:pr-5';

export default function AdminPaymentsPage() {
  const t = useT();
  const payments = useSubscriptionPayments();
  const labels = t.subscription;
  const money = (amount: number) =>
    amount === 0 ? labels.free : t.categories.price.fixed(formatAmount(amount));
  return (
    <AdminScreen title={t.care.paymentsTitle}>
      <BackLink to="/admin">{t.admin.back}</BackLink>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
          {t.care.paymentsTitle}
        </h1>
        <p className="m-0 text-base leading-snug text-muted">{t.care.paymentsHint}</p>
      </div>
      {payments.isPending ? (
        <Loading />
      ) : payments.isError ? (
        <LoadError error={payments.error} onRetry={() => payments.refetch()} />
      ) : (
        <>
          <div className="glass box-border flex flex-col gap-1 self-start rounded-[18px] px-5 py-4">
            <span className="text-sm text-muted">{labels.monthTotal}</span>
            <span className="font-display text-2xl leading-tight font-bold tabular-nums">
              {t.categories.price.fixed(formatAmount(payments.data.monthTotal))}
            </span>
          </div>
          {payments.data.payments.length === 0 ? (
            <p className="m-0 text-base text-muted">{labels.noPayments}</p>
          ) : (
            <div
              role="region"
              aria-label={labels.history}
              tabIndex={0}
              className="glass box-border overflow-x-auto rounded-[22px]"
            >
              <table className="w-full min-w-[600px] border-collapse">
                <caption className="sr-only">{labels.history}</caption>
                <thead>
                  <tr className="border-b border-line">
                    {[labels.colMaster, labels.colAmount, labels.colPeriod, labels.colDate].map((label) => (
                      <th key={label} scope="col" className={headCell}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payments.data.payments.map((payment) => (
                    <tr key={payment.id} className="border-b border-line last:border-b-0">
                      <th scope="row" className={`${cell} text-left font-semibold`}>
                        <Link
                          to={`/admin/ustalar/${payment.master.id}`}
                          className="flex min-h-11 items-center text-brand-ink underline underline-offset-4"
                        >
                          {payment.master.fullName}
                        </Link>
                        <PersonPhone phone={payment.master.phone} />
                      </th>
                      <td className={`${cell} font-semibold whitespace-nowrap tabular-nums`}>
                        {money(payment.amount)}
                      </td>
                      <td className={`${cell} whitespace-nowrap tabular-nums`}>
                        {labels.period(formatDay(payment.startsAt, t), formatDay(payment.endsAt, t))}
                      </td>
                      <td className={`${cell} whitespace-nowrap text-muted tabular-nums`}>
                        {formatDate(payment.createdAt, t)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </AdminScreen>
  );
}
