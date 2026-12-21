import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { errorText } from '../api/errors';
import { isServiceKey, useDistricts } from '../catalog/hooks';
import { priceText } from '../catalog/pricing';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { BackLink, MasterScreen } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { LoadError, Loading } from '../components/QueryState';
import { useLanguage, useT } from '../i18n/LanguageProvider';
import { formatKm } from '../master/format';
import { isApiCode, useAvailableOrders, useTakeOrder } from '../master/hooks';
import { useMasterLocation } from '../master/location';
import type { AvailableOrder } from '../master/types';
import { pause } from '../motion';
import { districtName, formatDate, visitLabel } from '../orders/format';
import type { MasterNotice } from './MasterAvailablePage';

const LEAVING_CODES = ['ORDER_TAKEN', 'DEBT_LIMIT_REACHED'];

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </svg>
  );
}

export default function MasterAvailableOrderPage() {
  const t = useT();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { id } = useParams();
  const orderId = Number(id);
  const title = t.orders.number(String(id ?? ''));
  const location = useMasterLocation();
  const orders = useAvailableOrders(location.position);
  const districts = useDistricts();
  const take = useTakeOrder();
  const [done, setDone] = useState(false);
  const kept = useRef<AvailableOrder | undefined>(undefined);
  const found = orders.data?.find((order) => order.id === orderId);
  if (found) {
    kept.current = found;
  }
  const order = found ?? (take.isPending || take.isSuccess ? kept.current : undefined);
  const back = <BackLink to="/usta">{t.master.available.title}</BackLink>;

  if (orders.isPending) {
    return (
      <MasterScreen title={title}>
        {back}
        <Loading />
      </MasterScreen>
    );
  }
  if (orders.isError && !orders.data) {
    return (
      <MasterScreen title={title}>
        {back}
        <LoadError error={orders.error} onRetry={() => orders.refetch()} />
      </MasterScreen>
    );
  }
  if (!order) {
    return (
      <MasterScreen title={title}>
        {back}
        <p className="m-0 font-display text-xl leading-snug font-semibold">{t.master.available.gone}</p>
      </MasterScreen>
    );
  }

  const accept = () => {
    if (take.isPending || done) {
      return;
    }
    take.mutate(order.id, {
      onSuccess: async (taken) => {
        setDone(true);
        await pause(700);
        navigate(`/usta/buyurtmalar/${taken.id}`, { replace: true, state: { taken: true } });
      },
      onError: (error) => {
        if (isApiCode(error, 'ORDER_TAKEN')) {
          navigate('/usta', { replace: true, state: { notice: 'taken' } satisfies MasterNotice });
        }
        if (isApiCode(error, 'DEBT_LIMIT_REACHED')) {
          navigate('/usta', { replace: true, state: { notice: 'debt' } satisfies MasterNotice });
        }
      },
    });
  };

  const place = districtName(order.districtId, districts.data, t);

  return (
    <MasterScreen title={title}>
      {back}
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[24px] leading-tight font-bold tracking-tight">
          {t.orders.number(String(order.id))}
        </h1>
        <p className="m-0 text-sm text-muted">{formatDate(order.createdAt, t)}</p>
      </div>

      <section className="rise box-border flex flex-col gap-3 rounded-[22px] bg-gradient-to-br from-[color-mix(in_srgb,var(--color-brand)_95%,white)] to-[color-mix(in_srgb,var(--color-brand)_80%,black)] p-5 text-on-brand shadow-[0_18px_34px_-16px_color-mix(in_srgb,var(--color-brand)_90%,transparent)]">
        <div className="flex items-center gap-3">
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-[13px] ${
              order.category === 'elektr' ? 'bg-accent text-on-accent' : 'bg-white/20 text-on-brand'
            }`}
          >
            <CategoryIcon slug={order.category} size={22} />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="m-0 text-sm text-on-brand">{t.categories.titles[order.category]}</p>
            <p className="m-0 font-display text-xl leading-snug font-semibold">
              {isServiceKey(order.serviceKey) ? t.categories.services[order.serviceKey] : order.serviceKey}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.urgent && (
            <span className="inline-flex h-7 items-center rounded-full bg-[#dc2626] px-3 text-[13px] font-semibold text-white">
              {t.orders.urgent}
            </span>
          )}
          <span className="font-display text-2xl font-bold tabular-nums">
            {priceText(order.priceKind, order.total, t)}
          </span>
        </div>
      </section>

      <section className="glass box-border flex flex-col gap-3 rounded-[22px] p-4">
        <dl className="m-0 grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.master.available.district}</dt>
            <dd className="m-0 text-base font-medium">{place}</dd>
          </div>
          {order.distanceKm !== null && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-sm text-muted">{t.master.available.distanceLabel}</dt>
              <dd className="m-0 text-base font-medium tabular-nums">
                {t.master.available.distance(formatKm(order.distanceKm, language))}
              </dd>
            </div>
          )}
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">{t.orders.time}</dt>
            <dd className="m-0 text-base font-medium">{visitLabel(order, t, new Date())}</dd>
          </div>
          {order.description && (
            <div className="col-span-2 flex flex-col gap-0.5">
              <dt className="text-sm text-muted">{t.orders.description}</dt>
              <dd className="m-0 text-base break-words whitespace-pre-line">{order.description}</dd>
            </div>
          )}
        </dl>
        {order.photos.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="m-0 text-sm text-muted">{t.orders.photos}</p>
            <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
              {order.photos.map((photo, index) => (
                <li key={photo.id} className="aspect-square overflow-hidden rounded-[14px] bg-brand-tint">
                  <img
                    src={`/api/orders/${order.id}/photos/${photo.id}`}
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

      <p className="m-0 flex items-start gap-2.5 rounded-[18px] bg-brand-tint p-3.5 text-sm leading-snug font-medium text-brand-ink">
        <LockIcon />
        {t.master.available.hidden}
      </p>

      <FormError
        message={
          take.error && !LEAVING_CODES.some((code) => isApiCode(take.error, code))
            ? errorText(take.error, t)
            : undefined
        }
      />
      <Button
        variant="primary"
        busy={take.isPending}
        done={done}
        disabled={take.isPending || done}
        onClick={accept}
      >
        {t.master.available.take}
      </Button>
    </MasterScreen>
  );
}
