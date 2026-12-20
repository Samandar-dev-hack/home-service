import { useId, useState } from 'react';
import { errorText } from '../api/errors';
import {
  masterDocumentUrl,
  useAdminMasters,
  useDecideMaster,
  type AdminMaster,
  type MasterDecision,
} from '../admin/hooks';
import type { MasterStatus } from '../auth/types';
import { useDistricts } from '../catalog/hooks';
import { Button } from '../components/Button';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { CheckIcon, PhoneIcon } from '../components/icons';
import { MasterSummary } from '../components/MasterSummary';
import { RatingLine } from '../components/Stars';
import { LoadError, Loading } from '../components/QueryState';
import { useT } from '../i18n/LanguageProvider';
import { formatPhone } from '../orders/format';

const filters: MasterStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

function MasterCard({ master, decide }: { master: AdminMaster; decide: ReturnType<typeof useDecideMaster> }) {
  const t = useT();
  const id = useId();
  const districts = useDistricts();
  const mine = decide.variables?.userId === master.userId;
  const pending = decide.isPending && mine ? decide.variables?.decision : undefined;
  const run = (decision: MasterDecision) => {
    if (decide.isPending) {
      return;
    }
    decide.mutate({ userId: master.userId, decision });
  };
  return (
    <article aria-labelledby={id} className="glass rise box-border flex flex-col gap-3.5 rounded-[22px] p-4">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="m-0 font-display text-lg leading-snug font-semibold">
          {master.fullName}
        </h2>
        <a
          href={`tel:${master.phone}`}
          className="flex min-h-11 items-center gap-2 self-start text-base font-semibold text-brand-ink tabular-nums no-underline"
        >
          <PhoneIcon />
          {formatPhone(master.phone)}
        </a>
      </div>
      <RatingLine rating={master.rating} />
      <MasterSummary
        categories={master.categories}
        districtIds={master.districtIds}
        about={master.about}
        appliedAt={master.appliedAt}
        districts={districts.data}
      />
      {master.documents.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
          {master.documents.map((document, index) => {
            const url = masterDocumentUrl(master.userId, document.id);
            return (
              <li key={document.id} className="aspect-square overflow-hidden rounded-[14px] bg-brand-tint">
                <a href={url} target="_blank" rel="noopener noreferrer" className="block size-full">
                  <img
                    src={url}
                    alt={t.master.application.document(String(index + 1))}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      <FormError message={decide.error && mine ? errorText(decide.error, t) : undefined} />
      <div className="grid grid-cols-2 gap-3">
        {master.status !== 'APPROVED' && (
          <Button
            variant="primary"
            busy={pending === 'approve'}
            disabled={decide.isPending}
            onClick={() => run('approve')}
            className={master.status === 'REJECTED' ? 'col-span-2' : ''}
          >
            {t.admin.approve}
          </Button>
        )}
        {master.status !== 'REJECTED' && (
          <button
            type="button"
            onClick={() => run('reject')}
            disabled={decide.isPending}
            className={`press box-border flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-error bg-surface px-4 text-base font-semibold text-error disabled:opacity-60 ${
              master.status === 'APPROVED' ? 'col-span-2' : ''
            }`}
          >
            {pending === 'reject' && (
              <span
                aria-hidden="true"
                className="size-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-current border-t-transparent"
              />
            )}
            {t.admin.reject}
          </button>
        )}
      </div>
    </article>
  );
}

export default function AdminMastersPage() {
  const t = useT();
  const [status, setStatus] = useState<MasterStatus>('PENDING');
  const masters = useAdminMasters(status);
  const decide = useDecideMaster();
  const shown = decide.isSuccess ? { name: decide.data.fullName, decision: decide.variables.decision } : null;
  return (
    <AdminScreen title={t.admin.mastersTitle}>
      <BackLink to="/admin">{t.admin.back}</BackLink>
      <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-tight">
        {t.admin.mastersTitle}
      </h1>
      <div role="group" aria-label={t.admin.filterLabel} className="flex flex-wrap gap-2">
        {filters.map((filter) => {
          const on = filter === status;
          return (
            <button
              key={filter}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setStatus(filter);
                decide.reset();
              }}
              className={`press box-border min-h-11 rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 ${
                on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface/75 text-ink'
              }`}
            >
              {t.admin.filters[filter]}
            </button>
          );
        })}
      </div>
      <div role="status">
        {shown && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {shown.decision === 'approve'
              ? t.admin.approvedDone(shown.name)
              : t.admin.rejectedDone(shown.name)}
          </p>
        )}
      </div>
      {masters.isPending ? (
        <Loading />
      ) : masters.isError ? (
        <LoadError error={masters.error} onRetry={() => masters.refetch()} />
      ) : masters.data.length === 0 ? (
        <p className="m-0 text-base text-muted">{t.admin.empty}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 md:items-start">
          {masters.data.map((master) => (
            <MasterCard key={master.userId} master={master} decide={decide} />
          ))}
        </div>
      )}
    </AdminScreen>
  );
}
