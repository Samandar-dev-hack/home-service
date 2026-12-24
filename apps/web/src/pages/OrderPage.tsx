import { useId, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ADDRESS_LIMIT, useAddresses } from '../addresses/hooks';
import { ApiError } from '../api/client';
import { errorText } from '../api/errors';
import { formatAmount } from '../catalog/categories';
import { isServiceKey, useCatalog, useDistricts, type CatalogService } from '../catalog/hooks';
import { quote } from '../catalog/pricing';
import {
  AddressFields,
  addressProblem,
  emptyAddress,
  toNewAddress,
  type AddressDraft,
  type AddressProblem,
} from '../components/AddressFields';
import { Button } from '../components/Button';
import { CategoryIcon } from '../components/CategoryIcon';
import { BackLink, CustomerScreen } from '../components/CustomerScreen';
import { FormError } from '../components/FormError';
import { BoltIcon, CheckIcon, WarningIcon } from '../components/icons';
import { PriceBreakdown } from '../components/PriceBreakdown';
import { LoadError, Loading } from '../components/QueryState';
import { useMe } from '../auth/hooks';
import { Field } from '../components/Field';
import { useT } from '../i18n/LanguageProvider';
import {
  addressLine,
  formatPhone,
  shortDate,
  tashkentDay,
  visitWindows,
  weekdayOf,
  windowText,
} from '../orders/format';
import { newClientKey, useCreateOrder } from '../orders/hooks';
import { paymentMethods, type CreateOrderInput, type PaymentMethod } from '../orders/types';

type When = 'ASAP' | number;

const LATER_DAYS = [2, 3, 4, 5, 6];

type DayOption = { value: When; name: string; top: string; number: string; month: string };

const chipBase =
  'box-border flex min-h-11 cursor-pointer items-center justify-center font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2';

const chipTone = (chosen: boolean) => (chosen ? 'bg-brand text-on-brand' : 'glass text-ink');

function Steps() {
  const t = useT();
  const labels = [t.order.steps.service, t.order.steps.place];
  return (
    <ol aria-label={t.order.steps.label} className="m-0 flex list-none gap-2 p-0">
      {labels.map((label, index) => {
        const done = index === 0;
        return (
          <li
            key={label}
            aria-current={done ? undefined : 'step'}
            className="flex min-w-0 flex-1 flex-col gap-1.5"
          >
            <span aria-hidden="true" className={`h-1.5 rounded-full ${done ? 'bg-ok' : 'bg-brand'}`} />
            <span
              className={`flex items-center gap-1 text-xs leading-tight font-semibold ${
                done ? 'text-ok' : 'text-brand-ink'
              }`}
            >
              {done ? <CheckIcon size={12} /> : <span aria-hidden="true">{index + 1}.</span>}
              <span className="min-w-0">{label}</span>
              {done && <span className="sr-only">{`, ${t.order.stepDone}`}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`glass box-border flex flex-col gap-3 rounded-[22px] p-4 ${className}`}>{children}</div>
  );
}

export default function OrderPage() {
  const t = useT();
  const [params] = useSearchParams();
  const catalog = useCatalog();
  const key = params.get('xizmat') ?? '';
  if (catalog.isPending) {
    return (
      <CustomerScreen tabs={false}>
        <Loading />
      </CustomerScreen>
    );
  }
  if (catalog.isError) {
    return (
      <CustomerScreen tabs={false}>
        <LoadError error={catalog.error} onRetry={() => catalog.refetch()} />
      </CustomerScreen>
    );
  }
  const service = catalog.data.find((item) => item.key === key && isServiceKey(item.key));
  if (!service) {
    return (
      <CustomerScreen>
        <FormError message={t.errors.SERVICE_INVALID} />
        <Link
          to="/mijoz"
          className="flex min-h-11 items-center self-start text-base font-semibold text-brand-ink"
        >
          {t.notFound.home}
        </Link>
      </CustomerScreen>
    );
  }
  return <OrderForm key={service.key} service={service} initialUrgent={params.get('shoshilinch') === '1'} />;
}

function OrderForm({ service, initialUrgent }: { service: CatalogService; initialUrgent: boolean }) {
  const t = useT();
  const navigate = useNavigate();
  const ids = useId();
  const [clientKey] = useState(newClientKey);
  const [urgent, setUrgent] = useState(initialUrgent);
  const [choice, setChoice] = useState<number | 'new' | null>(null);
  const [draft, setDraft] = useState<AddressDraft>(emptyAddress);
  const [problem, setProblem] = useState<AddressProblem | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);
  const [when, setWhen] = useState<When>('ASAP');
  const [startHour, setStartHour] = useState<number | null>(null);
  const [timeMissing, setTimeMissing] = useState(false);
  const me = useMe();
  const [phone, setPhone] = useState(() => (me.data ? formatPhone(me.data.phone) : ''));
  const [phoneMissing, setPhoneMissing] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [paymentMissing, setPaymentMissing] = useState(false);
  const addresses = useAddresses();
  const districts = useDistricts();
  const create = useCreateOrder();

  const onSite = service.priceKind === 'ON_SITE';
  const price = quote(service, urgent);
  const saved = addresses.data ?? [];
  const selected = choice ?? saved[0]?.id ?? 'new';
  const canSave = saved.length < ADDRESS_LIMIT;
  const now = new Date();
  const day: When = urgent ? 'ASAP' : when;
  const windows = day === 'ASAP' ? [] : visitWindows(day, now);
  const leafOf = (offset: number, top: string, name: string): DayOption => {
    const date = tashkentDay(now, offset);
    const [, month, dayOfMonth] = date.split('-').map(Number);
    return { value: offset, name, top, number: String(dayOfMonth), month: t.dates.months[month - 1] };
  };
  const dayOptions: DayOption[] = [
    { value: 'ASAP', name: t.order.slots.ASAP, top: '', number: '', month: '' },
    leafOf(0, t.order.slots.TODAY, t.order.slots.TODAY),
    leafOf(
      1,
      t.order.slots.TOMORROW,
      `${t.order.slots.TOMORROW}, ${weekdayOf(tashkentDay(now, 1), t)}, ${shortDate(tashkentDay(now, 1), t)}`,
    ),
    ...LATER_DAYS.map((offset) => {
      const date = tashkentDay(now, offset);
      const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
      return leafOf(offset, t.dates.weekdaysShort[weekday], `${weekdayOf(date, t)}, ${shortDate(date, t)}`);
    }),
  ];
  const shownDays = urgent ? dayOptions.slice(0, 1) : dayOptions;
  const serviceName = isServiceKey(service.key) ? t.categories.services[service.key] : service.key;
  const addressOptions: { value: number | 'new'; text: string }[] = [
    ...saved.map((address) => ({ value: address.id, text: addressLine(address, districts.data, t) })),
    { value: 'new', text: t.order.newAddress },
  ];

  const toggleUrgent = (value: boolean) => {
    setUrgent(value);
    if (value) {
      setWhen('ASAP');
      setStartHour(null);
      setTimeMissing(false);
    }
  };

  const chooseDay = (value: When) => {
    setWhen(value);
    if (value === 'ASAP') {
      setStartHour(null);
      setTimeMissing(false);
    } else if (startHour !== null && !visitWindows(value, new Date()).includes(startHour)) {
      setStartHour(null);
    }
  };

  const submit = () => {
    if (create.isPending) {
      return;
    }
    const input: CreateOrderInput = {
      serviceKey: service.key,
      urgent,
      timeSlot: day === 'ASAP' ? 'ASAP' : 'SCHEDULED',
      clientKey,
      phone: phone.trim(),
      paymentMethod: payment ?? 'CASH',
    };
    if (day !== 'ASAP' && startHour !== null) {
      input.visit = { date: tashkentDay(new Date(), day), startHour };
    }
    const noTime = day !== 'ASAP' && startHour === null;
    setTimeMissing(noTime);
    const noPhone = !phone.trim();
    setPhoneMissing(noPhone);
    setPaymentMissing(payment === null);
    if (selected === 'new') {
      const issue = addressProblem(draft);
      setProblem(issue);
      if (issue) {
        return;
      }
      input.address = { ...toNewAddress(draft), save: canSave && saveAddress };
    } else {
      input.addressId = selected;
    }
    if (noPhone || noTime || payment === null) {
      return;
    }
    create.reset();
    create.mutate(input, {
      onSuccess: (order) =>
        navigate(`/mijoz/buyurtmalar/${order.id}`, { replace: true, state: { created: true } }),
    });
  };

  const phoneErrorId = `${ids}-phone-error`;
  const timeErrorId = `${ids}-time-error`;
  const phoneRejected = create.error instanceof ApiError && create.error.code === 'PHONE_INVALID';
  const backTo = `/mijoz/xizmat/${service.category}${initialUrgent ? '?shoshilinch=1' : ''}`;

  return (
    <CustomerScreen title={serviceName} tabs={false}>
      <BackLink to={backTo}>{t.categories.titles[service.category]}</BackLink>
      <div className="flex items-center gap-3">
        <span
          className={`flex size-12 shrink-0 items-center justify-center rounded-[14px] ${
            service.category === 'elektr' ? 'bg-accent text-on-accent' : 'bg-brand-tint text-brand-ink'
          }`}
        >
          <CategoryIcon slug={service.category} />
        </span>
        <h1 className="m-0 font-display text-[24px] leading-tight font-bold tracking-tight lg:text-[40px]">
          {serviceName}
        </h1>
      </div>
      <Steps />

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10">
        <section className="flex flex-col gap-4">
          <h2 className="m-0 font-display text-xl leading-snug font-semibold">{t.order.steps.place}</h2>

          {onSite && (
            <div className="flex flex-col gap-1 rounded-[18px] border border-accent/70 bg-accent/15 p-3.5 text-ink">
              <p className="m-0 text-base font-semibold">{t.order.feeTitle(formatAmount(price.total))}</p>
              <p className="m-0 text-sm text-ink">{t.order.feeNote}</p>
            </div>
          )}

          {service.category === 'elektr' && (
            <p className="m-0 flex items-start gap-2.5 rounded-[18px] border border-error/30 bg-error/10 p-3.5 text-sm leading-snug font-medium text-error">
              <WarningIcon size={20} />
              {t.order.danger}
            </p>
          )}

          <label className="glass box-border flex min-h-16 cursor-pointer items-center gap-3 rounded-[18px] p-3.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base font-semibold">{t.order.urgent}</span>
              <span className="text-sm text-muted">{t.order.urgentHint}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={urgent}
              onChange={(event) => toggleUrgent(event.target.checked)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`relative h-8 w-14 shrink-0 rounded-full transition-colors duration-300 ${
                urgent ? 'bg-[#dc2626]' : 'bg-line-strong'
              }`}
            >
              <span
                className={`absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform duration-300 ${
                  urgent ? 'translate-x-6' : ''
                }`}
              />
            </span>
          </label>

          <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 text-base font-semibold">{t.order.address}</legend>
            {addresses.isPending && <Loading />}
            {addresses.isError && <LoadError error={addresses.error} onRetry={() => addresses.refetch()} />}
            {saved.length > 0 &&
              addressOptions.map((option) => (
                <label
                  key={option.value}
                  className={`box-border flex min-h-14 cursor-pointer items-center gap-3 rounded-[16px] border px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${
                    selected === option.value ? 'border-brand-ink bg-brand-tint' : 'glass'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${ids}-address`}
                    checked={selected === option.value}
                    onChange={() => {
                      setChoice(option.value);
                      setProblem(null);
                    }}
                    className="size-5 shrink-0 accent-brand"
                  />
                  <span className="min-w-0 text-base">{option.text}</span>
                </label>
              ))}
          </fieldset>

          {selected === 'new' && !addresses.isPending && (
            <Card>
              <AddressFields
                value={draft}
                onChange={(value) => {
                  setDraft(value);
                  if (problem && !addressProblem(value)) {
                    setProblem(null);
                  }
                }}
                districts={districts.data}
                problem={problem}
              />
              {canSave && (
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(event) => setSaveAddress(event.target.checked)}
                    className="size-5 shrink-0 accent-brand"
                  />
                  {t.order.saveAddress}
                </label>
              )}
            </Card>
          )}

          <div className="flex flex-col gap-1.5">
            <Field
              label={t.common.phone}
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                if (phoneMissing && event.target.value.trim()) {
                  setPhoneMissing(false);
                }
              }}
              aria-invalid={phoneMissing || phoneRejected || undefined}
              describedBy={phoneMissing || phoneRejected ? phoneErrorId : undefined}
              hint={t.order.contactHint}
            />
            {phoneMissing && (
              <p id={phoneErrorId} role="alert" className="m-0 text-sm font-medium text-error">
                {t.errors.PHONE_INVALID}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <p id={`${ids}-day`} className="m-0 text-base font-semibold">
              {t.order.time}
            </p>
            <div role="radiogroup" aria-labelledby={`${ids}-day`} className="grid grid-cols-4 gap-2">
              {shownDays.map((option) => {
                const chosen = day === option.value;
                const soft = chosen ? 'text-on-brand/80' : 'text-muted';
                return (
                  <label
                    key={option.value}
                    className={`${chipBase} min-h-[4.75rem] flex-col gap-1 rounded-[18px] px-1 py-2 leading-none ${chipTone(chosen)}`}
                  >
                    <input
                      type="radio"
                      name={`${ids}-day`}
                      value={String(option.value)}
                      checked={chosen}
                      aria-label={option.name}
                      onChange={() => chooseDay(option.value)}
                      className="sr-only"
                    />
                    {option.value === 'ASAP' ? (
                      <>
                        <span
                          className={`grid size-8 place-items-center rounded-full ${chosen ? 'bg-on-brand/15 text-accent' : 'bg-accent text-on-accent'}`}
                        >
                          <BoltIcon size={18} />
                        </span>
                        <span className="text-sm">{option.name}</span>
                      </>
                    ) : (
                      <>
                        <span className={`max-w-full truncate text-xs font-semibold ${soft}`}>
                          {option.top}
                        </span>
                        <span className="text-2xl font-bold tabular-nums">{option.number}</span>
                        <span className={`text-xs font-medium ${soft}`}>{option.month}</span>
                      </>
                    )}
                  </label>
                );
              })}
            </div>
            {urgent && <p className="m-0 text-sm text-muted">{t.order.urgentAsap}</p>}
          </div>

          {day !== 'ASAP' && (
            <div className="flex flex-col gap-2">
              <p id={`${ids}-window`} className="m-0 text-base font-semibold">
                {t.order.window}
              </p>
              <div
                role="radiogroup"
                aria-labelledby={`${ids}-window`}
                aria-describedby={timeMissing ? timeErrorId : undefined}
                aria-invalid={timeMissing || undefined}
                className="grid grid-cols-3 gap-2"
              >
                {windows.map((hour) => {
                  const chosen = startHour === hour;
                  return (
                    <label
                      key={hour}
                      className={`${chipBase} rounded-[14px] px-1 text-center text-sm tabular-nums ${chipTone(chosen)}`}
                    >
                      <input
                        type="radio"
                        name={`${ids}-window`}
                        value={String(hour)}
                        checked={chosen}
                        onChange={() => {
                          setStartHour(hour);
                          setTimeMissing(false);
                        }}
                        className="sr-only"
                      />
                      {windowText(hour)}
                    </label>
                  );
                })}
              </div>
              {timeMissing && (
                <p id={timeErrorId} role="alert" className="m-0 text-sm font-medium text-error">
                  {t.errors.TIME_INVALID}
                </p>
              )}
            </div>
          )}
          <fieldset
            className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
            aria-describedby={paymentMissing ? `${ids}-payment-error` : undefined}
          >
            <legend className="mb-2 p-0 text-base font-semibold">{t.payment.question}</legend>
            <div className="grid grid-cols-2 gap-2">
              {paymentMethods.map((method) => {
                const chosen = payment === method;
                return (
                  <label
                    key={method}
                    className={`${chipBase} flex-col gap-0.5 rounded-[16px] px-3 py-2.5 text-center ${chipTone(chosen)}`}
                  >
                    <input
                      type="radio"
                      name={`${ids}-payment`}
                      value={method}
                      checked={chosen}
                      onChange={() => {
                        setPayment(method);
                        setPaymentMissing(false);
                      }}
                      className="sr-only"
                    />
                    <span className="text-base font-semibold">{t.payment.methods[method]}</span>
                    <span className="text-xs leading-snug font-normal opacity-80">
                      {t.payment.hints[method]}
                    </span>
                  </label>
                );
              })}
            </div>
            {paymentMissing && (
              <p id={`${ids}-payment-error`} role="alert" className="m-0 text-sm font-medium text-error">
                {t.payment.missing}
              </p>
            )}
          </fieldset>
        </section>
        <aside
          aria-label={t.order.summary}
          className="flex flex-col gap-4 lg:sticky lg:top-6 lg:rounded-[28px] lg:border lg:border-line lg:bg-surface lg:p-7 lg:shadow-[0_24px_48px_-32px_rgb(11_27_63/0.45)]"
        >
          <p className="m-0 hidden font-display text-xl leading-snug font-semibold lg:block">{serviceName}</p>
          <PriceBreakdown price={price} title={t.order.summary} />

          <FormError message={create.error ? errorText(create.error, t) : undefined} />

          <Button variant="primary" onClick={submit} busy={create.isPending} disabled={create.isPending}>
            {create.isPending ? t.order.sending : t.order.submit}
          </Button>
        </aside>
      </div>
    </CustomerScreen>
  );
}
