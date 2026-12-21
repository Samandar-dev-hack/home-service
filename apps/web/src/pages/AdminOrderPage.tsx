import { useId, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { serviceTitle } from '../admin/format';
import {
  canAdminCancel,
  useAdminCancelOrder,
  useAdminOrder,
  useAssignOrder,
  useOrderCandidates,
  type AdminOrderDetail,
  type Person,
} from '../admin/hooks';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import { useDistricts } from '../catalog/hooks';
import { priceText, shownPriceKind } from '../catalog/pricing';
import { CategoryIcon } from '../components/CategoryIcon';
import { AdminScreen, BackLink } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { CheckIcon, MapIcon, WarningIcon } from '../components/icons';
import { PersonPhone } from '../components/PersonPhone';
import { PriceBreakdown } from '../components/PriceBreakdown';
import { QuoteSummary } from '../components/QuoteSummary';
import { LoadError, Loading } from '../components/QueryState';
import { ReasonDialog } from '../components/ReasonDialog';
import { ReviewCard } from '../components/ReviewCard';
import { StatusChip } from '../components/StatusChip';
import { WaitingBadge } from '../components/WaitingBadge';
import { FreeWarrantyPrice, WarrantyBadge, WarrantyLinks } from '../components/Warranty';
import { WorkPhotosSection } from '../components/WorkPhotos';
import { WorkReport } from '../components/WorkReport';
import { useT } from '../i18n/LanguageProvider';
import { districtName, formatDate, mapLink, visitLabel } from '../orders/format';

const card = 'glass box-border flex flex-col gap-3 rounded-[22px] p-4';

function PersonLine({ label, person, empty }: { label: string; person: Person | null; empty?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="m-0 flex flex-col">
        {person ? (
          <>
            <span className="text-base font-semibold">{person.fullName}</span>
            <PersonPhone phone={person.phone} />
          </>
        ) : (
          <span className="text-base">{empty}</span>
        )}
      </dd>
    </div>
  );
}

function People({ order }: { order: AdminOrderDetail }) {
  const t = useT();
  const extraPhone =
    order.contactPhone && order.contactPhone !== order.customer.phone ? order.contactPhone : null;
  return (
    <section className={card}>
      <dl className="m-0 flex flex-col gap-3">
        <PersonLine label={t.admin.orders.customer} person={order.customer} />
        {extraPhone && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.admin.orders.contactPhone}</dt>
            <dd className="m-0">
              <PersonPhone phone={extraPhone} />
            </dd>
          </div>
        )}
        <PersonLine label={t.admin.orders.master} person={order.master} empty={t.admin.orders.noMaster} />
      </dl>
    </section>
  );
}

function Place({ order }: { order: AdminOrderDetail }) {
  const t = useT();
  const districts = useDistricts();
  const place = [districtName(order.districtId, districts.data, t), order.addressText]
    .filter(Boolean)
    .join(', ');
  return (
    <section className={card}>
      <dl className="m-0 flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-muted">{t.orders.address}</dt>
          <dd className="m-0 text-base font-medium">{place}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm text-muted">{t.orders.time}</dt>
          <dd className="m-0 text-base">{visitLabel(order, t, new Date())}</dd>
        </div>
        {order.etaMinutes !== null && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.orders.etaLabel}</dt>
            <dd className="m-0 text-base">{t.orders.eta(String(order.etaMinutes))}</dd>
          </div>
        )}
        {order.description && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.orders.description}</dt>
            <dd className="m-0 text-base break-words whitespace-pre-line">{order.description}</dd>
          </div>
        )}
      </dl>
      {order.latitude !== null && order.longitude !== null && (
        <a
          href={mapLink(order.latitude, order.longitude)}
          target="_blank"
          rel="noopener noreferrer"
          className="press box-border flex min-h-12 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-3 text-[15px] font-semibold text-brand-ink no-underline"
        >
          <MapIcon />
          {t.orders.openMap}
        </a>
      )}
    </section>
  );
}

function History({ order }: { order: AdminOrderDetail }) {
  const t = useT();
  const id = useId();
  return (
    <section className={card}>
      <h2 id={id} className="m-0 text-base font-semibold">
        {t.orders.history}
      </h2>
      <ol aria-labelledby={id} className="m-0 flex list-none flex-col gap-2.5 p-0">
        {order.events.map((event, index) => (
          <li key={`${event.status}-${event.createdAt}-${index}`} className="flex gap-3">
            <span
              aria-hidden="true"
              className={`mt-1.5 size-2.5 shrink-0 rounded-full ${event.status === 'CANCELLED' ? 'bg-error' : 'bg-brand'}`}
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-base font-semibold">
                {t.orders.status[event.status]}
                {event.actorRole && (
                  <span className="font-normal text-muted"> · {t.admin.orders.actors[event.actorRole]}</span>
                )}
              </span>
              <span className="text-sm text-muted tabular-nums">{formatDate(event.createdAt, t)}</span>
              {event.note && (
                <span className="text-sm break-words">
                  {event.note === 'master-rejected'
                    ? t.admin.orders.masterRejectedNote
                    : event.note === 'warranty'
                      ? t.warranty.assignedNote
                      : event.note}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function AssignSection({
  order,
  onAssigned,
}: {
  order: AdminOrderDetail;
  onAssigned: (name: string) => void;
}) {
  const t = useT();
  const id = useId();
  const candidates = useOrderCandidates(order.id, true);
  const assign = useAssignOrder(order.id);
  return (
    <section aria-labelledby={id} className={card}>
      <div className="flex flex-col gap-1">
        <h2 id={id} className="m-0 text-base font-semibold">
          {t.admin.orders.assignTitle}
        </h2>
        <p className="m-0 text-sm text-muted">{t.admin.orders.assignHint}</p>
      </div>
      <FormError message={assign.error ? errorText(assign.error, t) : undefined} />
      {candidates.isPending ? (
        <Loading />
      ) : candidates.isError ? (
        <LoadError error={candidates.error} onRetry={() => candidates.refetch()} />
      ) : candidates.data.length === 0 ? (
        <p className="m-0 text-base text-muted">{t.admin.orders.noCandidates}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {candidates.data.map((master) => {
            const nameId = `${id}-${master.id}`;
            const debtId = `${nameId}-debt`;
            const busy = assign.isPending && assign.variables === master.id;
            return (
              <li
                key={master.id}
                aria-labelledby={nameId}
                className="box-border flex flex-wrap items-center gap-3 rounded-[16px] border border-line bg-surface p-3"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span id={nameId} className="text-base font-semibold">
                    {master.fullName}
                  </span>
                  <PersonPhone phone={master.phone} />
                  <span className="text-sm text-muted">{t.admin.orders.active(String(master.active))}</span>
                  {master.debtBlocked && (
                    <span id={debtId} className="flex items-center gap-1.5 text-sm font-semibold text-error">
                      <WarningIcon size={16} />
                      {t.admin.orders.debtBlocked}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  aria-label={t.admin.orders.assignTo(master.fullName)}
                  aria-describedby={master.debtBlocked ? debtId : undefined}
                  disabled={assign.isPending || master.debtBlocked}
                  onClick={() =>
                    assign.mutate(master.id, {
                      onSuccess: (updated) => onAssigned(updated.master?.fullName ?? master.fullName),
                    })
                  }
                  className="press box-border flex h-11 min-w-28 items-center justify-center gap-2 rounded-[14px] border-0 bg-brand px-4 text-base font-semibold text-on-brand disabled:opacity-60"
                >
                  {busy && (
                    <span
                      aria-hidden="true"
                      className="size-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-current border-t-transparent"
                    />
                  )}
                  {t.admin.orders.assign}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CancelDialog({
  orderId,
  onClose,
  onDone,
}: {
  orderId: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const cancel = useAdminCancelOrder(orderId);
  return (
    <ReasonDialog
      title={t.orders.cancelTitle}
      label={t.orders.cancelReason}
      confirmLabel={t.orders.cancelConfirm}
      closeLabel={t.orders.cancelClose}
      requiredText={t.errors.CANCEL_REASON_REQUIRED}
      pending={cancel.isPending}
      error={cancel.error}
      onSubmit={(reason) => cancel.mutate(reason, { onSuccess: onDone })}
      onClose={onClose}
    />
  );
}

function PlatformShare({ fee, paid }: { fee: number; paid: boolean }) {
  const t = useT();
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="glass box-border flex items-center justify-between gap-3 rounded-[22px] p-4"
    >
      <span id={id} className="text-base font-semibold">
        {t.earnings.fees}
      </span>
      <span className="flex flex-col items-end gap-0.5">
        <span className="font-display text-lg font-bold tabular-nums">{priceText('FIXED', fee, t)}</span>
        <span className={`text-sm font-semibold ${paid ? 'text-ok' : 'text-error'}`}>
          {paid ? t.earnings.paid : t.earnings.notPaid}
        </span>
      </span>
    </div>
  );
}

function CustomerPaid({ paid, expected }: { paid: number; expected: number }) {
  const t = useT();
  const extra = paid - expected;
  return (
    <div className="glass box-border flex flex-col gap-1.5 rounded-[22px] p-4">
      <p className="m-0 text-base font-semibold tabular-nums">
        {t.admin.orders.customerPaid(priceText('FIXED', paid, t))}
      </p>
      {extra > 0 && (
        <p className="m-0 flex items-center gap-2 text-sm font-semibold text-error tabular-nums">
          <WarningIcon size={18} />
          {t.admin.orders.overpaid(priceText('FIXED', extra, t))}
        </p>
      )}
    </div>
  );
}

export default function AdminOrderPage() {
  const t = useT();
  const { id } = useParams();
  const orderId = Number(id);
  const title = t.orders.number(String(id ?? ''));
  const order = useAdminOrder(orderId);
  const [announce, setAnnounce] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const back = <BackLink to="/admin/buyurtmalar">{t.admin.orders.title}</BackLink>;

  const notFound =
    !Number.isInteger(orderId) ||
    orderId <= 0 ||
    (order.error instanceof ApiError && order.error.status === 404);

  if (notFound) {
    return (
      <AdminScreen title={title}>
        {back}
        <p className="m-0 font-display text-xl font-semibold">{t.orders.notFound}</p>
      </AdminScreen>
    );
  }
  if (order.isPending) {
    return (
      <AdminScreen title={title}>
        {back}
        <Loading />
      </AdminScreen>
    );
  }
  if (order.isError && !order.data) {
    return (
      <AdminScreen title={title}>
        {back}
        <LoadError error={order.error} onRetry={() => order.refetch()} />
      </AdminScreen>
    );
  }

  const data = order.data;

  return (
    <AdminScreen title={title}>
      {back}
      <div className="flex flex-col gap-1">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="m-0 font-display text-[24px] leading-tight font-bold tracking-tight outline-none"
        >
          {t.orders.number(String(data.id))}
        </h1>
        <p className="m-0 text-sm text-muted">{formatDate(data.createdAt, t)}</p>
      </div>

      <div role="status" className="empty:hidden">
        {announce && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {announce}
          </p>
        )}
      </div>

      <section className="box-border flex flex-col gap-3 rounded-[22px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_80%,black)] p-5 text-on-brand shadow-[0_18px_34px_-16px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]">
        <div className="flex items-center gap-3">
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-[13px] ${
              data.category === 'elektr' ? 'bg-accent text-on-accent' : 'bg-white/20 text-on-brand'
            }`}
          >
            <CategoryIcon slug={data.category} size={22} />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="m-0 text-sm text-on-brand">{t.categories.titles[data.category]}</p>
            <p className="m-0 font-display text-xl leading-snug font-semibold">
              {serviceTitle(data.serviceKey, t)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={data.status} onBrand />
          <WaitingBadge order={data} />
          {data.warrantyOf !== null && <WarrantyBadge onBrand />}
          {data.urgent && (
            <span className="inline-flex h-7 items-center rounded-full bg-[#dc2626] px-3 text-[13px] font-semibold text-white">
              {t.orders.urgent}
            </span>
          )}
        </div>
        {data.status === 'CANCELLED' && data.cancelReason && (
          <p className="m-0 text-base break-words">{t.orders.cancelledReason(data.cancelReason)}</p>
        )}
      </section>

      <WarrantyLinks
        base="/admin/buyurtmalar"
        warrantyOf={data.warrantyOf}
        warrantyOrderId={data.warrantyOrderId}
      />

      <div className="grid gap-5 md:grid-cols-2 md:items-start">
        <div className="flex flex-col gap-5">
          {data.status === 'NEW' && (
            <AssignSection
              order={data}
              onAssigned={(name) => {
                setAnnounce(t.admin.orders.assigned(name));
                headingRef.current?.focus();
              }}
            />
          )}
          <People order={data} />
          <Place order={data} />
        </div>
        <div className="flex flex-col gap-5">
          {data.warrantyOf !== null ? (
            <FreeWarrantyPrice />
          ) : (
            <PriceBreakdown
              price={{
                kind: shownPriceKind(data.priceKind, data.quote?.status ?? null),
                base: data.baseAmount,
                surcharge: data.surcharge,
                total: data.total,
              }}
              title={t.orders.price}
            />
          )}
          {data.platformFee !== null && (
            <PlatformShare fee={data.platformFee} paid={data.feePaidAt !== null} />
          )}
          {data.paidAmount !== null && (
            <CustomerPaid paid={data.paidAmount} expected={data.total + (data.materialsAmount ?? 0)} />
          )}
          {data.quote && <QuoteSummary quote={data.quote} />}
          {data.review && (
            <ReviewCard title={t.review.customerTitle} review={data.review} author={data.customer.fullName} />
          )}
          <WorkReport materialsAmount={data.materialsAmount} note={data.masterNote} />
          <WorkPhotosSection
            photos={data.workPhotos}
            srcOf={(photoId) => `/api/admin/orders/${data.id}/work-photos/${photoId}`}
          />
          <History order={data} />
        </div>
      </div>

      {canAdminCancel(data.status) && (
        <button
          ref={openerRef}
          type="button"
          onClick={() => setCancelOpen(true)}
          className="press box-border flex h-12 w-full items-center justify-center rounded-[14px] border-[1.5px] border-error bg-surface px-4 text-base font-semibold text-error md:w-auto md:self-start"
        >
          {t.orders.cancel}
        </button>
      )}

      {cancelOpen && (
        <CancelDialog
          orderId={data.id}
          onClose={() => {
            setCancelOpen(false);
            openerRef.current?.focus();
          }}
          onDone={() => {
            setCancelOpen(false);
            setAnnounce(t.master.order.cancelled);
            setTimeout(() => headingRef.current?.focus());
          }}
        />
      )}
    </AdminScreen>
  );
}
