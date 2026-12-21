import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { serviceTitle } from '../admin/format';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import { formatAmount } from '../catalog/categories';
import { isServiceKey, useDistricts } from '../catalog/hooks';
import { INSPECTION_FEE, priceText, shownPriceKind, urgentSurcharge } from '../catalog/pricing';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { BackLink, CustomerScreen } from '../components/CustomerScreen';
import { Dialog } from '../components/Dialog';
import { FormError } from '../components/FormError';
import {
  CheckIcon,
  Chevron,
  CloseIcon,
  MapIcon,
  PhoneIcon,
  ShieldIcon,
  TruckIcon,
  WarningIcon,
} from '../components/icons';
import { PriceBreakdown } from '../components/PriceBreakdown';
import { LoadError, Loading } from '../components/QueryState';
import { ReasonDialog } from '../components/ReasonDialog';
import { ReviewCard } from '../components/ReviewCard';
import { StarPicker } from '../components/Stars';
import { StatusChip } from '../components/StatusChip';
import { FreeWarrantyPrice, WarrantyBadge, WarrantyLinks } from '../components/Warranty';
import { WorkPhotosSection } from '../components/WorkPhotos';
import { WorkReport } from '../components/WorkReport';
import { useT } from '../i18n/LanguageProvider';
import { digitsOnly } from '../master/format';
import { districtName, formatDate, formatTime, initialsOf, mapLink, visitLabel } from '../orders/format';
import {
  useAnswerQuote,
  useCallWarranty,
  useCancelOrder,
  useComplain,
  useConfirmOrder,
  useOrder,
  useReviewOrder,
} from '../orders/hooks';
import type { OrderDetail, OrderQuote, OrderStatus } from '../orders/types';

const flow: OrderStatus[] = [
  'NEW',
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY',
  'IN_PROGRESS',
  'DONE_BY_MASTER',
  'CONFIRMED',
];

type Step = { status: OrderStatus; state: 'done' | 'now' | 'next' | 'cancelled'; time: string };

function timelineOf(order: OrderDetail): Step[] {
  const timeOf = (status: OrderStatus) => {
    const event = [...order.events].reverse().find((item) => item.status === status);
    return event ? formatTime(event.createdAt) : '';
  };
  if (order.status === 'CANCELLED') {
    const reached = new Set(order.events.map((event) => event.status));
    return [
      ...flow
        .filter((status) => reached.has(status))
        .map((status): Step => ({ status, state: 'done', time: timeOf(status) })),
      { status: 'CANCELLED', state: 'cancelled', time: timeOf('CANCELLED') },
    ];
  }
  const current = flow.indexOf(order.status);
  return flow.map((status, index): Step => {
    const done = index < current || order.status === 'CONFIRMED';
    const now = index === current && !done;
    return { status, state: done ? 'done' : now ? 'now' : 'next', time: done || now ? timeOf(status) : '' };
  });
}

function Timeline({ order }: { order: OrderDetail }) {
  const t = useT();
  const id = useId();
  const steps = timelineOf(order);
  return (
    <section className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
      <h2 id={id} className="m-0 text-base font-semibold">
        {t.orders.history}
      </h2>
      <ol aria-labelledby={id} className="m-0 flex list-none flex-col p-0">
        {steps.map((step, index) => {
          const last = index === steps.length - 1;
          const marker =
            step.state === 'done'
              ? 'bg-ok text-on-ok'
              : step.state === 'now'
                ? 'step-now bg-brand text-on-brand'
                : step.state === 'cancelled'
                  ? 'bg-error text-on-error'
                  : 'border-2 border-line-strong bg-surface';
          return (
            <li
              key={step.status}
              aria-current={step.state === 'now' || step.state === 'cancelled' ? 'step' : undefined}
              className="flex gap-3.5"
            >
              <span aria-hidden="true" className="flex w-6 shrink-0 flex-col items-center">
                <span
                  className={`box-border flex size-6 shrink-0 items-center justify-center rounded-full ${marker}`}
                >
                  {step.state === 'done' && <CheckIcon size={13} />}
                  {step.state === 'now' && <span className="size-2 rounded-full bg-on-brand" />}
                  {step.state === 'cancelled' && <CloseIcon size={12} />}
                </span>
                {!last && (
                  <span
                    className={`min-h-5 w-0.5 flex-1 transition-colors duration-500 ${
                      step.state === 'done' ? 'bg-ok' : 'bg-line'
                    }`}
                  />
                )}
              </span>
              <span
                className={`flex min-w-0 flex-1 items-start justify-between gap-2 pt-0.5 ${last ? '' : 'pb-4'}`}
              >
                <span
                  className={`text-[15px] leading-snug ${
                    step.state === 'now'
                      ? 'font-bold text-brand-ink'
                      : step.state === 'cancelled'
                        ? 'font-bold text-error'
                        : step.state === 'done'
                          ? 'font-medium text-ink'
                          : 'font-medium text-muted'
                  }`}
                >
                  {t.orders.status[step.status]}
                  {step.state === 'done' && <span className="sr-only">{`, ${t.order.stepDone}`}</span>}
                </span>
                {step.time && <span className="shrink-0 text-sm text-muted tabular-nums">{step.time}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function EtaCard({ minutes, setAt }: { minutes: number; setAt: string | null }) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const start = setAt ? new Date(setAt).getTime() : now;
  const elapsed = Math.max(0, (now - start) / 60_000);
  const left = Math.max(0, Math.ceil(minutes - elapsed));
  const progress = minutes > 0 ? Math.min(1, elapsed / minutes) : 1;
  return (
    <section
      role="status"
      aria-label={t.orders.etaLabel}
      className="rise box-border flex flex-col gap-3 rounded-[22px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_80%,black)] p-4 text-on-brand shadow-[0_18px_34px_-16px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]"
    >
      <p className="m-0 text-sm text-on-brand">{t.orders.etaLabel}</p>
      <p className="m-0 font-display text-[28px] leading-none font-bold tracking-tight">
        {left > 0 ? t.orders.eta(String(left)) : t.orders.arriving}
      </p>
      <div aria-hidden="true" className="road mx-[17px] my-3">
        <span className="road-fill" style={{ width: `${progress * 100}%` }} />
        <span className="road-truck" style={{ left: `${progress * 100}%` }}>
          <TruckIcon size={20} />
        </span>
      </div>
    </section>
  );
}

function VerifiedBadge() {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 items-center self-start border-0 bg-transparent p-0 font-sans"
      >
        <span className="inline-flex h-7 items-center gap-1 rounded-full bg-ok/15 pr-1.5 pl-3 text-[13px] leading-none font-semibold whitespace-nowrap text-ok">
          <CheckIcon size={14} />
          {t.orders.verified}
          <Chevron className={`size-4 transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
        </span>
      </button>
      {open && (
        <p id={id} className="m-0 text-sm leading-snug text-muted">
          {t.orders.verifiedHint}
        </p>
      )}
    </>
  );
}

function MasterCard({ order }: { order: OrderDetail }) {
  const t = useT();
  if (!order.master) {
    return null;
  }
  return (
    <section className="glass box-border flex flex-col gap-3.5 rounded-[22px] p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand font-display text-[17px] font-semibold text-on-brand">
          {initialsOf(order.master.fullName)}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="m-0 text-base leading-snug font-semibold">{order.master.fullName}</p>
          <p className="m-0 text-sm text-muted">
            {t.orders.master} · {t.categories.titles[order.category]}
          </p>
          {order.master.verified && <VerifiedBadge />}
        </div>
      </div>
      {order.master.phone && (
        <a
          href={`tel:${order.master.phone}`}
          className="press sheen relative box-border flex h-12 items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
        >
          <PhoneIcon />
          {t.orders.call}
        </a>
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
  const cancel = useCancelOrder(orderId);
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

const PAID_MAX = 100_000_000;

function ConfirmDialog({
  order,
  confirm,
  onClose,
  onDone,
}: {
  order: OrderDetail;
  confirm: ReturnType<typeof useConfirmOrder>;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const ids = useId();
  const [amount, setAmount] = useState('');
  const [tooBig, setTooBig] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const hintId = `${ids}-hint`;
  const errorId = `${ids}-error`;
  const pending = confirm.isPending;
  const refused =
    tooBig || (confirm.error instanceof ApiError && confirm.error.code === 'PAID_AMOUNT_INVALID');
  const message = tooBig
    ? t.errors.PAID_AMOUNT_INVALID
    : confirm.error
      ? errorText(confirm.error, t)
      : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) {
      return;
    }
    const paid = amount ? Number(amount) : undefined;
    if (paid !== undefined && paid > PAID_MAX) {
      setTooBig(true);
      fieldRef.current?.focus();
      return;
    }
    confirm.mutate(paid, { onSuccess: onDone });
  };

  return (
    <Dialog title={t.orders.confirmTitle} busy={pending} onClose={onClose} initialFocus={summaryRef}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div
          ref={summaryRef}
          tabIndex={-1}
          className="flex flex-col gap-1 rounded-[16px] bg-brand-tint p-3.5 text-ink outline-none"
        >
          <p className="m-0 text-base leading-snug font-semibold">{serviceTitle(order.serviceKey, t)}</p>
          <p className="m-0 text-sm tabular-nums">
            {order.warrantyOf !== null ? t.warranty.free : t.earnings.workLine(formatAmount(order.total))}
          </p>
          {order.materialsAmount !== null && (
            <p className="m-0 text-sm tabular-nums">
              {t.orders.materialsLine(formatAmount(order.materialsAmount))}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${ids}-paid`}
            className="text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
          >
            {t.orders.paidAmount}
          </label>
          <input
            ref={fieldRef}
            id={`${ids}-paid`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={amount ? formatAmount(Number(amount)) : ''}
            onChange={(event) => {
              setAmount(digitsOnly(event.target.value).slice(0, 12));
              setTooBig(false);
            }}
            aria-describedby={refused ? `${hintId} ${errorId}` : hintId}
            aria-invalid={refused || undefined}
            className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-4 text-lg font-semibold text-ink tabular-nums outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
          />
          <p id={hintId} className="m-0 text-sm leading-snug text-muted">
            {t.orders.paidAmountHint}
          </p>
        </div>
        <FormError id={errorId} message={message} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            {t.orders.cancelClose}
          </Button>
          <Button type="submit" variant="primary" busy={pending} disabled={pending}>
            {t.quote.approve}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function QuoteOffer({
  order,
  quote,
  answer,
  onApproved,
  onDeclined,
}: {
  order: OrderDetail;
  quote: OrderQuote;
  answer: ReturnType<typeof useAnswerQuote>;
  onApproved: () => void;
  onDeclined: () => void;
}) {
  const t = useT();
  const id = useId();
  const [declineOpen, setDeclineOpen] = useState(false);
  const surcharge = order.urgent ? urgentSurcharge(quote.amount) : 0;
  const fee = INSPECTION_FEE + (order.urgent ? urgentSurcharge(INSPECTION_FEE) : 0);
  const closeDecline = () => {
    setDeclineOpen(false);
    answer.reset();
  };
  return (
    <section
      aria-labelledby={id}
      className="rise box-border flex flex-col gap-3 rounded-[22px] border-2 border-accent bg-surface p-4 shadow-[0_18px_34px_-18px_rgb(199_154_0/0.7)]"
    >
      <div className="flex flex-col gap-1">
        <h2 id={id} className="m-0 font-display text-xl leading-snug font-semibold">
          {t.quote.customerTitle}
        </h2>
        <p className="m-0 text-sm text-muted">{t.quote.customerHint}</p>
      </div>
      <p className="m-0 text-base break-words whitespace-pre-line">{quote.note}</p>
      <dl className="m-0 flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3 text-base">
          <dt className="text-muted">{t.order.base}</dt>
          <dd className="m-0 font-medium tabular-nums">{priceText('FIXED', quote.amount, t)}</dd>
        </div>
        {surcharge > 0 && (
          <div className="flex items-baseline justify-between gap-3 text-base">
            <dt className="text-muted">{t.order.surcharge}</dt>
            <dd className="m-0 font-medium text-error tabular-nums">+{priceText('FIXED', surcharge, t)}</dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
          <dt className="text-base font-semibold">{t.order.total}</dt>
          <dd className="m-0 font-display text-2xl font-bold text-brand-ink tabular-nums">
            {priceText('FIXED', quote.amount + surcharge, t)}
          </dd>
        </div>
      </dl>
      <FormError message={answer.error && !declineOpen ? errorText(answer.error, t) : undefined} />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            answer.reset();
            setDeclineOpen(true);
          }}
          disabled={answer.isPending}
          className="press box-border flex h-12 w-full items-center justify-center rounded-[14px] border-[1.5px] border-error bg-surface px-4 text-base font-semibold text-error disabled:opacity-60"
        >
          {t.quote.decline}
        </button>
        <Button
          variant="primary"
          busy={answer.isPending && answer.variables === 'approve'}
          disabled={answer.isPending}
          onClick={() => answer.mutate('approve', { onSuccess: onApproved })}
        >
          {t.quote.approve}
        </Button>
      </div>
      {declineOpen && (
        <Dialog title={t.quote.declineTitle} busy={answer.isPending} onClose={closeDecline}>
          <p className="m-0 text-base leading-snug">{t.quote.declineText(priceText('FIXED', fee, t))}</p>
          <FormError message={answer.error ? errorText(answer.error, t) : undefined} />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={closeDecline} disabled={answer.isPending}>
              {t.orders.cancelClose}
            </Button>
            <button
              type="button"
              disabled={answer.isPending}
              onClick={() =>
                answer.mutate('decline', {
                  onSuccess: () => {
                    setDeclineOpen(false);
                    onDeclined();
                  },
                })
              }
              className="press box-border flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border-0 bg-[#dc2626] px-4 text-base font-semibold text-white disabled:opacity-70"
            >
              {answer.isPending && (
                <span
                  aria-hidden="true"
                  className="size-[18px] shrink-0 animate-spin rounded-full border-[2.5px] border-current border-t-transparent"
                />
              )}
              {t.quote.declineConfirm}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

const DAY_MS = 24 * 3_600_000;
const REVIEW_MAX = 300;
const COMPLAINT_MIN = 5;
const COMPLAINT_MAX = 500;
const WARRANTY_MIN = 5;
const WARRANTY_MAX = 300;

function ReviewForm({ orderId, onDone }: { orderId: number; onDone: () => void }) {
  const t = useT();
  const ids = useId();
  const review = useReviewOrder(orderId);
  const [stars, setStars] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [missing, setMissing] = useState(false);
  const errorId = `${ids}-error`;
  const message = missing ? t.review.pickStars : review.error ? errorText(review.error, t) : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (review.isPending) {
      return;
    }
    if (stars === null) {
      setMissing(true);
      return;
    }
    setMissing(false);
    const text = comment.trim();
    review.mutate(text ? { stars, comment: text } : { stars }, { onSuccess: onDone });
  };

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="rise box-border flex flex-col gap-3 rounded-[22px] border-2 border-accent bg-surface p-4 shadow-[0_18px_34px_-18px_rgb(199_154_0/0.7)]"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${ids}-title`} className="m-0 font-display text-xl leading-snug font-semibold">
          {t.review.title}
        </h2>
        <p className="m-0 text-sm text-muted">{t.review.hint}</p>
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <p
            id={`${ids}-legend`}
            className="m-0 text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
          >
            {t.review.legend}
          </p>
          <StarPicker
            value={stars}
            onChange={(value) => {
              setStars(value);
              setMissing(false);
            }}
            labelId={`${ids}-legend`}
            invalid={missing}
            describedBy={missing ? errorId : undefined}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${ids}-comment`}
            className="text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
          >
            {t.review.comment}
          </label>
          <textarea
            id={`${ids}-comment`}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
            maxLength={REVIEW_MAX}
            className="box-border w-full resize-none rounded-[14px] border border-line-strong bg-surface px-4 py-3 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
          />
        </div>
        <FormError id={errorId} message={message} />
        <Button type="submit" variant="primary" busy={review.isPending} disabled={review.isPending}>
          {t.review.submit}
        </Button>
      </form>
    </section>
  );
}

function WarrantyCard({ until, onCall }: { until: string; onCall: () => void }) {
  const t = useT();
  const id = useId();
  const daysLeft = Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / DAY_MS));
  return (
    <section aria-labelledby={id} className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-ok/15 text-ok">
          <ShieldIcon size={22} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={id} className="m-0 text-base font-semibold">
            {t.warranty.title}
          </h2>
          <p className="m-0 text-sm text-muted">{t.warranty.daysLeft(String(daysLeft))}</p>
        </div>
      </div>
      <p className="m-0 text-sm leading-snug text-muted">{t.warranty.scope}</p>
      <Button variant="outline" onClick={onCall}>
        {t.warranty.call}
      </Button>
    </section>
  );
}

function WarrantyDialog({
  orderId,
  onClose,
  onDone,
}: {
  orderId: number;
  onClose: () => void;
  onDone: (newId: number) => void;
}) {
  const t = useT();
  const call = useCallWarranty(orderId);
  return (
    <ReasonDialog
      title={t.warranty.call}
      label={t.warranty.label}
      hint={t.warranty.hint}
      confirmLabel={t.warranty.send}
      closeLabel={t.orders.cancelClose}
      requiredText={t.errors.WARRANTY_INVALID}
      minLength={WARRANTY_MIN}
      maxLength={WARRANTY_MAX}
      tone="primary"
      pending={call.isPending}
      error={call.error}
      onSubmit={(text) => call.mutate(text, { onSuccess: (order) => onDone(order.id) })}
      onClose={onClose}
    />
  );
}

function ComplaintDialog({
  orderId,
  onClose,
  onDone,
}: {
  orderId: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const complain = useComplain(orderId);
  return (
    <ReasonDialog
      title={t.complaint.open}
      label={t.complaint.label}
      confirmLabel={t.complaint.send}
      closeLabel={t.orders.cancelClose}
      requiredText={t.errors.COMPLAINT_INVALID}
      minLength={COMPLAINT_MIN}
      maxLength={COMPLAINT_MAX}
      tone="primary"
      pending={complain.isPending}
      error={complain.error}
      onSubmit={(text) => complain.mutate({ text }, { onSuccess: onDone })}
      onClose={onClose}
    />
  );
}

type ArrivalState = { created?: boolean; warranty?: boolean } | null;

export default function OrderStatusPage() {
  const { id } = useParams();
  return <OrderStatus key={id} id={id} />;
}

function OrderStatus({ id }: { id: string | undefined }) {
  const t = useT();
  const navigate = useNavigate();
  const orderId = Number(id);
  const title = t.orders.number(String(id ?? ''));
  const order = useOrder(orderId);
  const answer = useAnswerQuote(orderId);
  const confirm = useConfirmOrder(orderId);
  const districts = useDistricts();
  const location = useLocation();
  const arrival = location.state as ArrivalState;
  const [cancelOpen, setCancelOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [quoteApproved, setQuoteApproved] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [warrantyOpen, setWarrantyOpen] = useState(false);
  const [complaintOpen, setComplaintOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const complaintRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const back = <BackLink to="/mijoz/buyurtmalar">{t.orders.title}</BackLink>;

  const notFound =
    !Number.isInteger(orderId) ||
    orderId <= 0 ||
    (order.error instanceof ApiError && (order.error.status === 404 || order.error.status === 403));

  if (notFound) {
    return (
      <CustomerScreen title={title}>
        {back}
        <p className="m-0 font-display text-xl font-semibold">{t.orders.notFound}</p>
      </CustomerScreen>
    );
  }
  if (order.isPending) {
    return (
      <CustomerScreen title={title}>
        {back}
        <Loading />
      </CustomerScreen>
    );
  }
  if (order.isError && !order.data) {
    return (
      <CustomerScreen title={title}>
        {back}
        <LoadError error={order.error} onRetry={() => order.refetch()} />
      </CustomerScreen>
    );
  }

  const data = order.data;
  const place = [districtName(data.districtId, districts.data, t), data.addressText]
    .filter(Boolean)
    .join(', ');
  const cannotCancelNote = !data.canCancel && (data.status === 'ON_THE_WAY' || data.status === 'IN_PROGRESS');

  return (
    <CustomerScreen title={title}>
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

      {(arrival?.created || arrival?.warranty) && (
        <div role="status" className="pop flex flex-col gap-1 rounded-[18px] bg-ok/12 p-3.5 text-ok">
          <p className="m-0 flex items-center gap-2 text-base font-semibold">
            <CheckIcon size={18} />
            {arrival.warranty ? t.warranty.created : t.orders.created}
          </p>
        </div>
      )}

      <section className="rise box-border flex flex-col gap-3 rounded-[22px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_80%,black)] p-5 text-on-brand shadow-[0_18px_34px_-16px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]">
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
              {isServiceKey(data.serviceKey) ? t.categories.services[data.serviceKey] : data.serviceKey}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={data.status} onBrand />
          {data.warrantyOf !== null && <WarrantyBadge onBrand />}
          {data.urgent && (
            <span className="inline-flex h-7 items-center rounded-full bg-[#dc2626] px-3 text-[13px] font-semibold text-white">
              {t.orders.urgent}
            </span>
          )}
        </div>
        {data.status === 'NEW' && <p className="m-0 text-sm text-on-brand">{t.orders.searching}</p>}
      </section>

      <WarrantyLinks
        base="/mijoz/buyurtmalar"
        warrantyOf={data.warrantyOf}
        warrantyOrderId={data.warrantyOrderId}
      />

      {data.status === 'ON_THE_WAY' && data.quote?.status === 'SENT' && (
        <QuoteOffer
          order={data}
          quote={data.quote}
          answer={answer}
          onApproved={() => {
            setQuoteApproved(true);
            headingRef.current?.focus();
          }}
          onDeclined={() => headingRef.current?.focus()}
        />
      )}
      <div role="status" className="empty:hidden">
        {quoteApproved && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {t.quote.approvedThanks}
          </p>
        )}
      </div>

      {data.status === 'ON_THE_WAY' && data.etaMinutes !== null && (
        <EtaCard minutes={data.etaMinutes} setAt={data.etaSetAt} />
      )}

      {data.status === 'CANCELLED' && data.cancelReason && (
        <p className="m-0 flex items-start gap-2.5 rounded-[18px] border border-error/30 bg-error/10 p-3.5 text-sm leading-snug font-medium text-error">
          <WarningIcon size={20} />
          {t.orders.cancelledReason(data.cancelReason)}
        </p>
      )}

      <WorkReport materialsAmount={data.materialsAmount} note={data.masterNote} />
      <WorkPhotosSection
        photos={data.workPhotos}
        srcOf={(photoId) => `/api/orders/${data.id}/work-photos/${photoId}`}
      />
      {data.canConfirm && (
        <Button
          variant="primary"
          onClick={() => {
            confirm.reset();
            setConfirmOpen(true);
          }}
        >
          {t.orders.confirm}
        </Button>
      )}
      <div role="status">
        {confirmed && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {t.orders.confirmedThanks}
          </p>
        )}
      </div>

      {data.review ? (
        <ReviewCard title={t.review.yours} review={data.review} />
      ) : (
        data.canReview && (
          <ReviewForm
            orderId={data.id}
            onDone={() => {
              setReviewed(true);
              headingRef.current?.focus();
            }}
          />
        )
      )}
      <div role="status" className="empty:hidden">
        {reviewed && (
          <p className="pop m-0 flex items-center gap-2 rounded-[18px] bg-ok/12 p-3.5 text-base font-semibold text-ok">
            <CheckIcon size={18} />
            {t.review.thanks}
          </p>
        )}
      </div>

      {data.canCallWarranty && data.warrantyUntil && (
        <WarrantyCard until={data.warrantyUntil} onCall={() => setWarrantyOpen(true)} />
      )}

      <Timeline order={data} />
      <MasterCard order={data} />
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

      <section className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
        <dl className="m-0 flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.orders.address}</dt>
            <dd className="m-0 flex flex-col items-start gap-1 text-base">
              {place}
              {data.latitude !== null && data.longitude !== null && (
                <a
                  href={mapLink(data.latitude, data.longitude)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand-ink underline underline-offset-4"
                >
                  <MapIcon />
                  {t.orders.openMap}
                </a>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.orders.time}</dt>
            <dd className="m-0 text-base">{visitLabel(data, t, new Date())}</dd>
          </div>
          {data.description && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm text-muted">{t.orders.description}</dt>
              <dd className="m-0 text-base break-words whitespace-pre-line">{data.description}</dd>
            </div>
          )}
        </dl>
        {data.photos.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="m-0 text-sm text-muted">{t.orders.photos}</p>
            <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
              {data.photos.map((photo, index) => (
                <li key={photo.id} className="aspect-square overflow-hidden rounded-[14px] bg-brand-tint">
                  <img
                    src={`/api/orders/${data.id}/photos/${photo.id}`}
                    alt={t.order.photoAlt(String(index + 1))}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {data.canCancel && (
        <button
          ref={openerRef}
          type="button"
          onClick={() => setCancelOpen(true)}
          className="min-h-11 self-center border-0 bg-transparent px-3 font-sans text-[15px] font-medium text-muted underline underline-offset-4"
        >
          {t.orders.cancel}
        </button>
      )}
      {cannotCancelNote && (
        <p className="m-0 text-center text-sm leading-snug text-muted">{t.orders.cancelLocked}</p>
      )}
      {data.canComplain && (
        <button
          ref={complaintRef}
          type="button"
          onClick={() => setComplaintOpen(true)}
          className="min-h-11 self-center border-0 bg-transparent px-3 font-sans text-[15px] font-medium text-muted underline underline-offset-4"
        >
          {t.complaint.open}
        </button>
      )}
      <div role="status" className="empty:hidden">
        {data.complaintOpen && (
          <p className="m-0 text-center text-sm leading-snug font-medium text-muted">{t.complaint.sent}</p>
        )}
      </div>

      {confirmOpen && (
        <ConfirmDialog
          order={data}
          confirm={confirm}
          onClose={() => setConfirmOpen(false)}
          onDone={() => {
            setConfirmOpen(false);
            setConfirmed(true);
            setTimeout(() => headingRef.current?.focus());
          }}
        />
      )}
      {warrantyOpen && (
        <WarrantyDialog
          orderId={data.id}
          onClose={() => setWarrantyOpen(false)}
          onDone={(newId) => {
            setWarrantyOpen(false);
            navigate(`/mijoz/buyurtmalar/${newId}`, { state: { warranty: true } satisfies ArrivalState });
          }}
        />
      )}
      {complaintOpen && (
        <ComplaintDialog
          orderId={data.id}
          onClose={() => {
            setComplaintOpen(false);
            complaintRef.current?.focus();
          }}
          onDone={() => {
            setComplaintOpen(false);
            headingRef.current?.focus();
          }}
        />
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
            headingRef.current?.focus();
          }}
        />
      )}
    </CustomerScreen>
  );
}
