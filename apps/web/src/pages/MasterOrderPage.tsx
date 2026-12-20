import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import { formatAmount } from '../catalog/categories';
import { priceText, shownPriceKind } from '../catalog/pricing';
import { isServiceKey, useDistricts } from '../catalog/hooks';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { BackLink, MasterScreen } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { CameraIcon, CheckIcon, MapIcon, PhoneIcon, RouteIcon, TaxiIcon } from '../components/icons';
import { PriceBreakdown } from '../components/PriceBreakdown';
import { LoadError, Loading } from '../components/QueryState';
import { ReasonDialog } from '../components/ReasonDialog';
import { ReviewCard } from '../components/ReviewCard';
import { StatusChip } from '../components/StatusChip';
import { FreeWarrantyPrice, WarrantyBadge, WarrantyLinks } from '../components/Warranty';
import { WorkPhotosSection } from '../components/WorkPhotos';
import { WorkReport } from '../components/WorkReport';
import { useT } from '../i18n/LanguageProvider';
import {
  digitsOnly,
  ETA_CHOICES,
  MAX_MATERIALS,
  yandexMapLink,
  yandexRouteLink,
  yandexTaxiLink,
} from '../master/format';
import {
  MAX_WORK_PHOTOS,
  useForgetMasterOrder,
  useMasterOrder,
  useMasterOrderAction,
  useUploadWorkPhoto,
} from '../master/hooks';
import type { FinishInput, MasterAction, MasterOrder } from '../master/types';
import type { OrderQuote } from '../orders/types';
import { districtName, formatDate, formatPhone, initialsOf, visitLabel } from '../orders/format';
import type { MasterNotice } from './MasterAvailablePage';
import type { OrdersNotice } from './MasterOrdersPage';

const MAX_NOTE = 500;
const QUOTE_MIN = 1_000;
const QUOTE_MAX = 50_000_000;
const QUOTE_STEP = 1_000;
const QUOTE_DIGITS = 8;
const QUOTE_NOTE_MIN = 3;
const QUOTE_NOTE_MAX = 300;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const fieldLabel = 'text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase';

function needsQuote(order: MasterOrder): boolean {
  return order.priceKind === 'FROM' || order.priceKind === 'ON_SITE';
}

const linkButton =
  'press box-border flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-3 text-[15px] font-semibold text-brand-ink no-underline';

function EtaStep({ run, busy }: { run: (step: MasterAction) => void; busy: boolean }) {
  const t = useT();
  const ids = useId();
  const [eta, setEta] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2.5 p-0 text-base font-semibold">{t.master.order.etaQuestion}</legend>
        <div className="grid grid-cols-4 gap-2">
          {ETA_CHOICES.map((minutes) => {
            const on = eta === minutes;
            return (
              <label
                key={minutes}
                className={`press box-border flex min-h-12 cursor-pointer items-center justify-center rounded-[14px] border px-1 text-center text-[15px] leading-tight font-semibold transition-colors duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${
                  on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface/75 text-ink'
                }`}
              >
                <input
                  type="radio"
                  name={`${ids}-eta`}
                  value={minutes}
                  checked={on}
                  onChange={() => {
                    setEta(minutes);
                    setMissing(false);
                  }}
                  className="sr-only"
                />
                {t.master.order.minutes(String(minutes))}
              </label>
            );
          })}
        </div>
      </fieldset>
      <FormError message={missing ? t.errors.ETA_INVALID : undefined} />
      <Button
        variant="primary"
        busy={busy}
        disabled={busy}
        onClick={() => {
          if (eta === null) {
            setMissing(true);
            return;
          }
          run({ action: 'on-the-way', body: { etaMinutes: eta } });
        }}
      >
        {t.master.order.onTheWay}
      </Button>
    </div>
  );
}

function FinishStep({ run, busy }: { run: (step: MasterAction) => void; busy: boolean }) {
  const t = useT();
  const ids = useId();
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [invalid, setInvalid] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${ids}-materials`}
          className="text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
        >
          {t.master.order.materials}
        </label>
        <input
          id={`${ids}-materials`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={amount ? formatAmount(Number(amount)) : ''}
          onChange={(event) => {
            setAmount(digitsOnly(event.target.value));
            setInvalid(false);
          }}
          aria-describedby={`${ids}-materials-hint`}
          aria-invalid={invalid || undefined}
          className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-4 text-lg font-semibold text-ink tabular-nums outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        />
        <p id={`${ids}-materials-hint`} className="m-0 text-sm text-muted">
          {t.master.order.materialsHint}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${ids}-note`}
          className="text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
        >
          {t.master.order.note}
        </label>
        <textarea
          id={`${ids}-note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          maxLength={MAX_NOTE}
          className="box-border w-full resize-none rounded-[14px] border border-line-strong bg-surface/75 px-4 py-3 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        />
      </div>
      <FormError message={invalid ? t.errors.MATERIALS_INVALID : undefined} />
      <Button
        variant="primary"
        busy={busy}
        disabled={busy}
        onClick={() => {
          const materials = amount ? Number(amount) : null;
          if (materials !== null && (!Number.isSafeInteger(materials) || materials > MAX_MATERIALS)) {
            setInvalid(true);
            return;
          }
          const text = note.trim();
          const body: FinishInput = {
            ...(text ? { note: text } : {}),
            ...(materials !== null ? { materialsAmount: materials } : {}),
          };
          run({ action: 'finish', body });
        }}
      >
        {t.master.order.finish}
      </Button>
    </div>
  );
}

function QuoteForm({
  quote,
  urgent,
  run,
  busy,
  onKeep,
}: {
  quote: OrderQuote | null;
  urgent: boolean;
  run: (step: MasterAction) => void;
  busy: boolean;
  onKeep?: () => void;
}) {
  const t = useT();
  const ids = useId();
  const [amount, setAmount] = useState(quote ? String(quote.amount) : '');
  const [note, setNote] = useState(quote?.note ?? '');
  const [invalid, setInvalid] = useState<{ amount: boolean; note: boolean } | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const errorId = `${ids}-error`;

  useEffect(() => {
    if (quote) {
      amountRef.current?.focus();
    }
  }, []);

  const submit = () => {
    const value = Number(amount);
    const text = note.trim();
    const badAmount = !amount || value < QUOTE_MIN || value > QUOTE_MAX || value % QUOTE_STEP !== 0;
    const badNote = text.length < QUOTE_NOTE_MIN || text.length > QUOTE_NOTE_MAX;
    if (badAmount || badNote) {
      setInvalid({ amount: badAmount, note: badNote });
      amountRef.current?.focus();
      return;
    }
    setInvalid(null);
    run({ action: 'quote', body: { amount: value, note: text } });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-amount`} className={fieldLabel}>
          {t.quote.amount}
        </label>
        <input
          ref={amountRef}
          id={`${ids}-amount`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={amount ? formatAmount(Number(amount)) : ''}
          onChange={(event) => setAmount(digitsOnly(event.target.value, QUOTE_DIGITS))}
          aria-describedby={`${ids}-amount-hint${invalid ? ` ${errorId}` : ''}`}
          aria-invalid={invalid?.amount || undefined}
          className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-4 text-lg font-semibold text-ink tabular-nums outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        />
        <p id={`${ids}-amount-hint`} className="m-0 text-sm text-muted">
          {t.quote.amountHint}
          {urgent && <span className="mt-1 block font-semibold text-error">{t.quote.urgentHint}</span>}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-note`} className={fieldLabel}>
          {t.quote.note}
        </label>
        <textarea
          id={`${ids}-note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          maxLength={QUOTE_NOTE_MAX}
          aria-describedby={`${ids}-note-hint${invalid ? ` ${errorId}` : ''}`}
          aria-invalid={invalid?.note || undefined}
          className="box-border w-full resize-none rounded-[14px] border border-line-strong bg-surface/75 px-4 py-3 font-sans text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        />
        <p id={`${ids}-note-hint`} className="m-0 flex justify-between gap-3 text-sm text-muted">
          <span>{t.quote.noteHint}</span>
          <span className="shrink-0 tabular-nums">
            {note.length}/{QUOTE_NOTE_MAX}
          </span>
        </p>
      </div>
      <FormError id={errorId} message={invalid ? t.errors.QUOTE_INVALID : undefined} />
      <div className={onKeep ? 'grid grid-cols-2 gap-3' : 'flex flex-col'}>
        {onKeep && (
          <Button variant="outline" onClick={onKeep} disabled={busy}>
            {t.quote.keep}
          </Button>
        )}
        <Button variant="primary" busy={busy} disabled={busy} onClick={submit}>
          {t.quote.send}
        </Button>
      </div>
    </div>
  );
}

function QuoteCard({
  order,
  run,
  busy,
}: {
  order: MasterOrder;
  run: (step: MasterAction) => void;
  busy: boolean;
}) {
  const t = useT();
  const id = useId();
  const [editing, setEditing] = useState(false);
  const changeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const quote = order.quote;

  useEffect(() => {
    if (!editing && returnFocus.current) {
      returnFocus.current = false;
      changeRef.current?.focus();
    }
  }, [editing]);

  return (
    <section aria-labelledby={id} className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
      <h2 id={id} className="m-0 text-base font-semibold">
        {t.quote.title}
      </h2>
      {!quote ? (
        <>
          <p className="m-0 text-sm text-muted">{t.quote.needed}</p>
          <QuoteForm quote={null} urgent={order.urgent} run={run} busy={busy} />
        </>
      ) : editing && quote.status === 'SENT' ? (
        <QuoteForm
          quote={quote}
          urgent={order.urgent}
          run={run}
          busy={busy}
          onKeep={() => {
            returnFocus.current = true;
            setEditing(false);
          }}
        />
      ) : (
        <>
          <p className="m-0 font-display text-xl font-bold text-brand-ink tabular-nums">
            {priceText('FIXED', quote.amount, t)}
          </p>
          <p className="m-0 text-base break-words whitespace-pre-line">{quote.note}</p>
          {quote.status === 'APPROVED' ? (
            <Info text={t.quote.approved} tone="ok" />
          ) : (
            <>
              <Info text={t.quote.waiting} />
              <Button ref={changeRef} variant="outline" disabled={busy} onClick={() => setEditing(true)}>
                {t.quote.change}
              </Button>
            </>
          )}
        </>
      )}
    </section>
  );
}

function MasterWorkPhotos({ order }: { order: MasterOrder }) {
  const t = useT();
  const ids = useId();
  const upload = useUploadWorkPhoto(order.id);
  const [problem, setProblem] = useState<'PHOTO_INVALID' | 'PAYLOAD_TOO_LARGE' | null>(null);
  const canAdd = order.status === 'IN_PROGRESS';
  const count = order.workPhotos.length;
  const full = count >= MAX_WORK_PHOTOS;
  if (!canAdd && count === 0) {
    return null;
  }

  const add = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    if (!PHOTO_TYPES.includes(file.type)) {
      setProblem('PHOTO_INVALID');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setProblem('PAYLOAD_TOO_LARGE');
      return;
    }
    setProblem(null);
    upload.mutate(file);
  };

  const message = problem ? t.errors[problem] : upload.error ? errorText(upload.error, t) : undefined;

  return (
    <WorkPhotosSection
      photos={order.workPhotos}
      srcOf={(photoId) => `/api/master/orders/${order.id}/photos/${photoId}`}
      aside={<span className="text-sm text-muted tabular-nums">{t.workPhotos.count(String(count))}</span>}
    >
      {canAdd && (
        <label
          className={`box-border flex min-h-16 items-center gap-3 rounded-[18px] border border-dashed border-line-strong bg-surface/60 p-3.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${
            full || upload.isPending ? 'cursor-not-allowed opacity-60' : 'press cursor-pointer'
          }`}
        >
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={add}
            disabled={full || upload.isPending}
            aria-describedby={`${ids}-hint`}
            className="sr-only"
          />
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-brand-tint text-brand-ink">
            {upload.isPending ? (
              <span
                aria-hidden="true"
                className="size-5 animate-spin rounded-full border-[2.5px] border-current border-t-transparent"
              />
            ) : (
              <CameraIcon />
            )}
          </span>
          <span className="flex flex-col">
            <span className="text-base font-semibold">
              {upload.isPending ? t.workPhotos.uploading : t.workPhotos.add}
            </span>
            <span id={`${ids}-hint`} className="text-sm text-muted">
              {full ? t.workPhotos.full : t.workPhotos.hint}
            </span>
          </span>
        </label>
      )}
      <FormError message={message} />
    </WorkPhotosSection>
  );
}

function Info({ text, tone = 'brand' }: { text: string; tone?: 'brand' | 'ok' | 'error' }) {
  const tones = {
    brand: 'bg-brand-tint text-brand-ink',
    ok: 'bg-ok/12 text-ok',
    error: 'border border-error/30 bg-error/10 text-error',
  };
  return (
    <p
      className={`m-0 flex items-center gap-2 rounded-[18px] p-3.5 text-base leading-snug font-semibold ${tones[tone]}`}
    >
      {tone === 'ok' && <CheckIcon size={18} />}
      {text}
    </p>
  );
}

function AssignedStep({
  run,
  busy,
  onDecline,
}: {
  run: (step: MasterAction) => void;
  busy: boolean;
  onDecline: (opener: HTMLButtonElement) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 flex items-center gap-2 rounded-[18px] bg-accent p-3.5 text-base leading-snug font-semibold text-on-accent">
        {t.master.order.assigned}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={(event) => onDecline(event.currentTarget)}
          disabled={busy}
          className="press box-border flex h-12 w-full items-center justify-center rounded-[14px] border-[1.5px] border-error bg-surface px-4 text-base font-semibold text-error disabled:opacity-60"
        >
          {t.master.order.decline}
        </button>
        <Button variant="primary" busy={busy} disabled={busy} onClick={() => run({ action: 'accept' })}>
          {t.master.order.accept}
        </Button>
      </div>
    </div>
  );
}

function ActionPanel({
  order,
  run,
  busy,
  onDecline,
}: {
  order: MasterOrder;
  run: (step: MasterAction) => void;
  busy: boolean;
  onDecline: (opener: HTMLButtonElement) => void;
}) {
  const t = useT();
  switch (order.status) {
    case 'ASSIGNED':
      return <AssignedStep run={run} busy={busy} onDecline={onDecline} />;
    case 'ACCEPTED':
      return <EtaStep run={run} busy={busy} />;
    case 'ON_THE_WAY': {
      const quoted = needsQuote(order);
      const canStart = !quoted || order.quote?.status === 'APPROVED';
      return (
        <div className="flex flex-col gap-3">
          {order.etaMinutes !== null && <Info text={t.master.order.eta(String(order.etaMinutes))} />}
          {quoted && <QuoteCard key={order.quote?.sentAt ?? 'none'} order={order} run={run} busy={busy} />}
          {canStart ? (
            <Button variant="primary" busy={busy} disabled={busy} onClick={() => run({ action: 'start' })}>
              {t.master.order.start}
            </Button>
          ) : (
            <p className="m-0 text-center text-sm leading-snug text-muted">{t.quote.startLocked}</p>
          )}
        </div>
      );
    }
    case 'IN_PROGRESS':
      return <FinishStep run={run} busy={busy} />;
    case 'DONE_BY_MASTER':
      return <Info text={t.master.order.waitingConfirm} />;
    case 'CONFIRMED':
      return <Info text={t.master.order.confirmed} tone="ok" />;
    case 'CANCELLED':
      return <Info text={t.master.order.cancelled} tone="error" />;
    default:
      return null;
  }
}

export default function MasterOrderPage() {
  const t = useT();
  const { id } = useParams();
  const orderId = Number(id);
  const title = t.orders.number(String(id ?? ''));
  const navigate = useNavigate();
  const arrival = useLocation().state as { taken?: boolean } | null;
  const order = useMasterOrder(orderId);
  const districts = useDistricts();
  const action = useMasterOrderAction(orderId);
  const forget = useForgetMasterOrder();
  const [announce, setAnnounce] = useState('');
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const declineRef = useRef<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const releaseRef = useRef<HTMLButtonElement>(null);
  const back = <BackLink to="/usta/buyurtmalar">{t.master.orders.title}</BackLink>;

  const notFound =
    !Number.isInteger(orderId) ||
    orderId <= 0 ||
    (order.error instanceof ApiError && (order.error.status === 404 || order.error.status === 403));

  if (notFound) {
    return (
      <MasterScreen title={title}>
        {back}
        <p className="m-0 font-display text-xl font-semibold">{t.orders.notFound}</p>
      </MasterScreen>
    );
  }
  if (order.isPending) {
    return (
      <MasterScreen title={title}>
        {back}
        <Loading />
      </MasterScreen>
    );
  }
  if (order.isError && !order.data) {
    return (
      <MasterScreen title={title}>
        {back}
        <LoadError error={order.error} onRetry={() => order.refetch()} />
      </MasterScreen>
    );
  }

  const data = order.data;
  const place = [districtName(data.districtId, districts.data, t), data.addressText]
    .filter(Boolean)
    .join(', ');
  const located = data.latitude !== null && data.longitude !== null;

  const run = (step: MasterAction) => {
    if (action.isPending) {
      return;
    }
    setAnnounce('');
    action.mutate(step, {
      onSuccess: (result) => {
        if (step.action === 'release') {
          navigate('/usta', { replace: true, state: { notice: 'released' } satisfies MasterNotice });
          forget(orderId);
          return;
        }
        if (step.action === 'decline') {
          navigate('/usta/buyurtmalar', { replace: true, state: { declined: true } satisfies OrdersNotice });
          forget(orderId);
          return;
        }
        if (step.action === 'quote') {
          setAnnounce(t.quote.sent);
        } else if (result) {
          setAnnounce(t.master.order.updated(t.orders.status[result.order.status]));
        }
        headingRef.current?.focus();
      },
    });
  };

  return (
    <MasterScreen title={title}>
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

      <div role="status" className="flex flex-col gap-2 empty:hidden">
        {arrival?.taken && <Info text={t.master.order.taken} tone="ok" />}
        {announce && <p className="pop m-0 text-base font-semibold text-ok">{announce}</p>}
      </div>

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
      </section>

      <WarrantyLinks
        base="/usta/buyurtmalar"
        warrantyOf={data.warrantyOf}
        warrantyOrderId={data.warrantyOrderId}
      />

      <section className="glass box-border flex flex-col gap-3.5 rounded-[22px] p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand font-display text-[17px] font-semibold text-on-brand">
            {initialsOf(data.customer.fullName)}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="m-0 text-base leading-snug font-semibold">{data.customer.fullName}</p>
            {data.customer.phone && (
              <p className="m-0 text-sm text-muted tabular-nums">
                {t.master.order.customer} · {formatPhone(data.customer.phone)}
              </p>
            )}
          </div>
        </div>
        {data.customer.phone ? (
          <a
            href={`tel:${data.customer.phone}`}
            className="press sheen relative box-border flex h-12 items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-accent px-5 text-base font-semibold text-on-accent no-underline shadow-[0_10px_24px_-12px_rgb(199_154_0/0.8)]"
          >
            <PhoneIcon />
            {t.master.order.call}
          </a>
        ) : (
          <p className="m-0 text-sm text-muted">{t.master.available.hidden}</p>
        )}
      </section>

      <section className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
        <dl className="m-0 flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.orders.address}</dt>
            <dd className="m-0 text-base font-medium">
              {located ? (
                <a
                  href={yandexTaxiLink(data.latitude!, data.longitude!)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t.master.order.taxiLabel(place)}
                  className="press -mx-2 flex items-start gap-2 rounded-[12px] px-2 py-1.5 text-ink no-underline active:bg-brand-tint/60"
                >
                  <span className="mt-0.5 text-brand-ink">
                    <TaxiIcon />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="underline decoration-brand-ink/40 decoration-dotted underline-offset-4">
                      {place}
                    </span>
                    <span className="text-xs font-normal text-muted">{t.master.order.taxiHint}</span>
                  </span>
                </a>
              ) : (
                place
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
        {located && (
          <div className="flex flex-wrap gap-2">
            <a
              href={yandexMapLink(data.latitude!, data.longitude!)}
              target="_blank"
              rel="noopener noreferrer"
              className={linkButton}
            >
              <MapIcon />
              {t.orders.openMap}
            </a>
            <a
              href={yandexRouteLink(data.latitude!, data.longitude!)}
              target="_blank"
              rel="noopener noreferrer"
              className={linkButton}
            >
              <RouteIcon />
              {t.master.order.route}
            </a>
            <a
              href={yandexTaxiLink(data.latitude!, data.longitude!)}
              target="_blank"
              rel="noopener noreferrer"
              className={linkButton}
            >
              <TaxiIcon />
              {t.master.order.taxi}
            </a>
          </div>
        )}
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

      <WorkReport materialsAmount={data.materialsAmount} note={data.masterNote} />

      {data.review && (
        <ReviewCard title={t.review.customerTitle} review={data.review} author={data.customer.fullName} />
      )}

      <MasterWorkPhotos order={data} />

      <section className="flex flex-col gap-3">
        <FormError
          message={action.error && !releaseOpen && !declineOpen ? errorText(action.error, t) : undefined}
        />
        <ActionPanel
          key={data.status}
          order={data}
          run={run}
          busy={action.isPending}
          onDecline={(opener) => {
            declineRef.current = opener;
            action.reset();
            setDeclineOpen(true);
          }}
        />
      </section>

      {data.status === 'ACCEPTED' && (
        <button
          ref={releaseRef}
          type="button"
          onClick={() => {
            action.reset();
            setReleaseOpen(true);
          }}
          className="min-h-11 self-center border-0 bg-transparent px-3 font-sans text-[15px] font-medium text-muted underline underline-offset-4"
        >
          {t.master.order.release}
        </button>
      )}

      {releaseOpen && (
        <ReasonDialog
          title={t.master.order.releaseTitle}
          label={t.master.order.releaseReason}
          confirmLabel={t.master.order.releaseConfirm}
          closeLabel={t.orders.cancelClose}
          requiredText={t.errors.RELEASE_REASON_REQUIRED}
          pending={action.isPending}
          error={action.error}
          onSubmit={(reason) => run({ action: 'release', body: { reason } })}
          onClose={() => {
            setReleaseOpen(false);
            action.reset();
            releaseRef.current?.focus();
          }}
        />
      )}
      {declineOpen && (
        <ReasonDialog
          title={t.master.order.declineTitle}
          label={t.master.order.declineReason}
          confirmLabel={t.master.order.declineConfirm}
          closeLabel={t.orders.cancelClose}
          optional
          pending={action.isPending}
          error={action.error}
          onSubmit={(reason) => run({ action: 'decline', body: reason ? { reason } : {} })}
          onClose={() => {
            setDeclineOpen(false);
            action.reset();
            declineRef.current?.focus();
          }}
        />
      )}
    </MasterScreen>
  );
}
