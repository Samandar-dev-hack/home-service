import { useId, useState } from 'react';
import { Link } from 'react-router';
import { serviceTitle } from '../admin/format';
import { useMarkFeePaid, useUnpaidFees, type MasterPayments } from '../admin/hooks';
import { errorText } from '../api/errors';
import { formatAmount } from '../catalog/categories';
import { priceText } from '../catalog/pricing';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { CheckIcon, Chevron, WarningIcon } from '../components/icons';
import { PersonPhone } from '../components/PersonPhone';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { formatDate } from '../orders/format';

function MasterDebt({ row, pay }: { row: MasterPayments; pay: ReturnType<typeof useMarkFeePaid> }) {
  const t = useT();
  const id = useId();
  const listId = `${id}-orders`;
  const [open, setOpen] = useState(false);
  const mine = row.orders.some((order) => order.id === pay.variables);
  return (
    <article aria-labelledby={id} className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={id} className="m-0 font-display text-lg leading-snug font-semibold">
            {row.master.fullName}
          </h2>
          {row.blocked && (
            <span className="inline-flex h-7 items-center gap-1 self-start rounded-full bg-error/10 px-3 text-[13px] leading-none font-semibold whitespace-nowrap text-error">
              <WarningIcon size={14} />
              {t.care.overLimit}
            </span>
          )}
          <PersonPhone phone={row.master.phone} />
        </div>
        <p className="m-0 font-display text-xl font-bold text-error tabular-nums">
          {t.care.debt(formatAmount(row.unpaidTotal))}
        </p>
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        className="press box-border flex min-h-11 items-center justify-between gap-2 rounded-[14px] border border-line bg-surface px-4 text-[15px] font-semibold text-ink"
      >
        {t.care.ordersToggle(String(row.orders.length))}
        <Chevron className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
      </button>
      <FormError message={pay.error && mine ? errorText(pay.error, t) : undefined} />
      {open && (
        <ul id={listId} className="m-0 flex list-none flex-col gap-2 p-0">
          {row.orders.map((order) => {
            const busy = pay.isPending && pay.variables === order.id;
            return (
              <li
                key={order.id}
                className="box-border flex flex-wrap items-center gap-3 rounded-[16px] border border-line bg-surface p-3"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link
                    to={`/admin/buyurtmalar/${order.id}`}
                    className="text-base font-semibold text-brand-ink underline underline-offset-4"
                  >
                    {t.orders.number(String(order.id))}
                  </Link>
                  <span className="text-sm text-muted">{serviceTitle(order.serviceKey, t)}</span>
                  <span className="flex flex-wrap gap-x-3 text-sm text-muted tabular-nums">
                    {order.confirmedAt && <span>{formatDate(order.confirmedAt, t)}</span>}
                    <span>{t.earnings.workLine(formatAmount(order.workAmount))}</span>
                    <span className="font-semibold text-ink">
                      {t.earnings.feeLine(formatAmount(order.platformFee))}
                    </span>
                  </span>
                </span>
                {order.feePaidAt ? (
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ok">
                    <CheckIcon size={14} />
                    {t.earnings.paid}
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={t.care.markPaidLabel(String(order.id))}
                    disabled={pay.isPending}
                    onClick={() => pay.mutate(order.id)}
                    className="press box-border flex h-11 min-w-28 items-center justify-center gap-2 rounded-[14px] border-0 bg-brand px-4 text-base font-semibold text-on-brand disabled:opacity-60"
                  >
                    {busy && (
                      <span
                        aria-hidden="true"
                        className="size-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-current border-t-transparent"
                      />
                    )}
                    {t.care.markPaid}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

export default function AdminPaymentsPage() {
  const t = useT();
  const debts = useUnpaidFees();
  const pay = useMarkFeePaid();
  const limit = debts.data?.[0]?.limit;
  return (
    <AdminScreen title={t.care.paymentsTitle}>
      <BackLink to="/admin">{t.admin.back}</BackLink>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
          {t.care.paymentsTitle}
        </h1>
        <p className="m-0 text-base leading-snug text-muted">{t.care.paymentsHint}</p>
        {limit !== undefined && (
          <p className="m-0 text-base leading-snug text-muted tabular-nums">
            {t.care.limitNote(priceText('FIXED', limit, t))}
          </p>
        )}
      </div>
      <div role="status" className="empty:hidden">
        {pay.isSuccess && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {t.care.paidDone(String(pay.data.id))}
          </p>
        )}
      </div>
      {debts.isPending ? (
        <Loading />
      ) : debts.isError ? (
        <LoadError error={debts.error} onRetry={() => debts.refetch()} />
      ) : debts.data.length === 0 ? (
        <p className="m-0 text-base text-muted">{t.care.noDebt}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 md:items-start">
          {debts.data.map((row) => (
            <MasterDebt key={row.master.id} row={row} pay={pay} />
          ))}
        </div>
      )}
    </AdminScreen>
  );
}
