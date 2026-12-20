import { useId, useState } from 'react';
import { Link } from 'react-router';
import { serviceTitle } from '../admin/format';
import {
  useAdminComplaints,
  useResolveComplaint,
  type AdminComplaint,
  type ComplaintFilter,
} from '../admin/hooks';
import { errorText } from '../api/errors';
import { Button } from '../components/Button';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { CheckIcon } from '../components/icons';
import { LoadError, Loading } from '../components/QueryState';
import { StarsView } from '../components/Stars';
import type { Dictionary } from '../i18n';
import { useT } from '../i18n/LanguageProvider';
import { formatDate } from '../orders/format';

const filters: ComplaintFilter[] = ['open', 'resolved'];

function filterLabel(filter: ComplaintFilter, t: Dictionary): string {
  return filter === 'open' ? t.care.filterOpen : t.care.filterResolved;
}

function ComplaintCard({
  complaint,
  resolve,
}: {
  complaint: AdminComplaint;
  resolve: ReturnType<typeof useResolveComplaint>;
}) {
  const t = useT();
  const id = useId();
  const mine = resolve.variables === complaint.id;
  const low = complaint.kind === 'LOW_RATING';
  return (
    <article aria-labelledby={id} className="glass rise box-border flex flex-col gap-3 rounded-[22px] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="m-0 flex flex-wrap items-center gap-2 text-base font-semibold">
          <span
            className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold ${
              low ? 'bg-accent text-on-accent' : 'bg-error/12 text-error'
            }`}
          >
            {low ? t.care.kindLow : t.care.kindText}
          </span>
          <Link
            to={`/admin/buyurtmalar/${complaint.orderId}`}
            className="text-brand-ink underline underline-offset-4"
          >
            {t.orders.number(String(complaint.orderId))}
          </Link>
        </h2>
        <span className="text-sm text-muted tabular-nums">{formatDate(complaint.createdAt, t)}</span>
      </div>
      <p className="m-0 text-sm text-muted">{serviceTitle(complaint.serviceKey, t)}</p>
      {complaint.stars !== null && <StarsView value={complaint.stars} size={22} />}
      {complaint.text && <p className="m-0 text-base break-words whitespace-pre-line">{complaint.text}</p>}
      <dl className="m-0 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        <div className="flex gap-1">
          <dt className="text-muted">{t.admin.orders.customer}:</dt>
          <dd className="m-0">{complaint.customer.fullName}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted">{t.admin.orders.master}:</dt>
          <dd className="m-0">{complaint.master ? complaint.master.fullName : t.admin.orders.noMaster}</dd>
        </div>
      </dl>
      {complaint.resolvedAt ? (
        <p className="m-0 flex items-center gap-2 text-sm font-medium text-ok">
          <CheckIcon size={14} />
          {t.care.resolvedAt(formatDate(complaint.resolvedAt, t))}
        </p>
      ) : (
        <>
          <FormError message={resolve.error && mine ? errorText(resolve.error, t) : undefined} />
          <Button
            variant="outline"
            busy={resolve.isPending && mine}
            disabled={resolve.isPending}
            onClick={() => resolve.mutate(complaint.id)}
            className="md:w-auto md:self-start"
          >
            {t.care.resolve}
          </Button>
        </>
      )}
    </article>
  );
}

export default function AdminComplaintsPage() {
  const t = useT();
  const [filter, setFilter] = useState<ComplaintFilter>('open');
  const complaints = useAdminComplaints(filter);
  const resolve = useResolveComplaint();
  return (
    <AdminScreen title={t.care.complaintsTitle}>
      <BackLink to="/admin">{t.admin.back}</BackLink>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.care.complaintsTitle}
      </h1>
      <div role="group" aria-label={t.admin.filterLabel} className="flex flex-wrap gap-2">
        {filters.map((item) => {
          const on = item === filter;
          return (
            <button
              key={item}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setFilter(item);
                resolve.reset();
              }}
              className={`press box-border min-h-11 rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 ${
                on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface/75 text-ink'
              }`}
            >
              {filterLabel(item, t)}
            </button>
          );
        })}
      </div>
      <div role="status" className="empty:hidden">
        {resolve.isSuccess && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {t.care.resolvedDone}
          </p>
        )}
      </div>
      {complaints.isPending ? (
        <Loading />
      ) : complaints.isError ? (
        <LoadError error={complaints.error} onRetry={() => complaints.refetch()} />
      ) : complaints.data.length === 0 ? (
        <p className="m-0 text-base text-muted">{t.care.empty}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 md:items-start">
          {complaints.data.map((complaint) => (
            <ComplaintCard key={complaint.id} complaint={complaint} resolve={resolve} />
          ))}
        </div>
      )}
    </AdminScreen>
  );
}
