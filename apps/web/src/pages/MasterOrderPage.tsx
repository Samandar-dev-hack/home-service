import { useId, useRef, useState, type ChangeEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import { formatAmount } from '../catalog/categories';
import { shownPriceKind } from '../catalog/pricing';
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
import { digitsOnly, MAX_MATERIALS, yandexMapLink, yandexRouteLink, yandexTaxiLink } from '../master/format';
import {
  MAX_WORK_PHOTOS,
  useForgetMasterOrder,
  useMasterOrder,
  useMasterOrderAction,
  useUploadWorkPhoto,
} from '../master/hooks';
import type { FinishInput, MasterAction, MasterOrder } from '../master/types';
import { districtName, formatDate, formatPhone, initialsOf, visitLabel } from '../orders/format';
import type { MasterNotice } from './MasterAvailablePage';

const MAX_NOTE = 500;
const PRICE_MIN = 1_000;
const PRICE_MAX = 50_000_000;
const PRICE_STEP = 1_000;
const PRICE_DIGITS = 8;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const fieldLabel = 'text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase';

function needsPrice(order: MasterOrder): boolean {
  return order.priceKind === 'FROM' || order.priceKind === 'ON_SITE';
}

const linkButton =
  'press box-border flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-brand-ink bg-surface px-3 text-[15px] font-semibold text-brand-ink no-underline';

function FinishStep({
  order,
  run,
  busy,
}: {
  order: MasterOrder;
  run: (step: MasterAction) => void;
  busy: boolean;
}) {
  const t = useT();
  const ids = useId();
  const priced = needsPrice(order);
  const [note, setNote] = useState('');
  const [price, setPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [invalid, setInvalid] = useState<'price' | 'materials' | null>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-3">
      {priced && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-price`} className={fieldLabel}>
            {t.master.order.finalPrice}
          </label>
          <input
            ref={priceRef}
            id={`${ids}-price`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={price ? formatAmount(Number(price)) : ''}
            onChange={(event) => {
              setPrice(digitsOnly(event.target.value, PRICE_DIGITS));
              setInvalid(null);
            }}
            aria-describedby={`${ids}-price-hint`}
            aria-invalid={invalid === 'price' || undefined}
            className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-4 text-lg font-semibold text-ink tabular-nums outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
          />
          <p id={`${ids}-price-hint`} className="m-0 text-sm text-muted">
            {t.master.order.finalPriceHint}
            {order.urgent && (
              <span className="mt-1 block font-semibold text-error">{t.quote.urgentHint}</span>
            )}
          </p>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-materials`} className={fieldLabel}>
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
            setInvalid(null);
          }}
          aria-describedby={`${ids}-materials-hint`}
          aria-invalid={invalid === 'materials' || undefined}
          className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-4 text-lg font-semibold text-ink tabular-nums outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        />
        <p id={`${ids}-materials-hint`} className="m-0 text-sm text-muted">
          {t.master.order.materialsHint}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-note`} className={fieldLabel}>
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
      <FormError
        message={
          invalid === 'price'
            ? t.errors.QUOTE_INVALID
            : invalid === 'materials'
              ? t.errors.MATERIALS_INVALID
              : undefined
        }
      />
      <Button
        variant="primary"
        busy={busy}
        disabled={busy}
        onClick={() => {
          const value = Number(price);
          if (priced && (!price || value < PRICE_MIN || value > PRICE_MAX || value % PRICE_STEP !== 0)) {
            setInvalid('price');
            priceRef.current?.focus();
            return;
          }
          const materials = amount ? Number(amount) : null;
          if (materials !== null && (!Number.isSafeInteger(materials) || materials > MAX_MATERIALS)) {
            setInvalid('materials');
            return;
          }
          const text = note.trim();
          const body: FinishInput = {
            ...(text ? { note: text } : {}),
            ...(materials !== null ? { materialsAmount: materials } : {}),
            ...(priced ? { amount: value } : {}),
          };
          run({ action: 'finish', body });
        }}
      >
        {t.master.order.finish}
      </Button>
    </div>
  );
}

function MasterWorkPhotos({ order }: { order: MasterOrder }) {
  const t = useT();
  const ids = useId();
  const upload = useUploadWorkPhoto(order.id);
  const [problem, setProblem] = useState<'PHOTO_INVALID' | 'PAYLOAD_TOO_LARGE' | null>(null);
  const canAdd = order.status === 'ACCEPTED';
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

function ActionPanel({
  order,
  run,
  busy,
}: {
  order: MasterOrder;
  run: (step: MasterAction) => void;
  busy: boolean;
}) {
  const t = useT();
  switch (order.status) {
    case 'ACCEPTED':
      return <FinishStep order={order} run={run} busy={busy} />;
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
        if (result) {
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
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.payment.title}</dt>
            <dd className="m-0 text-base font-semibold">{t.payment.methods[data.paymentMethod]}</dd>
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
        <FormError message={action.error && !releaseOpen ? errorText(action.error, t) : undefined} />
        <ActionPanel key={data.status} order={data} run={run} busy={action.isPending} />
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
    </MasterScreen>
  );
}
