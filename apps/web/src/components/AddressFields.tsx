import { useEffect, useId, useRef, useState } from 'react';
import { reversePlace } from '../addresses/hooks';
import { errorText } from '../api/errors';
import type { District } from '../catalog/hooks';
import { useT } from '../i18n/LanguageProvider';
import { districtName } from '../orders/format';
import type { NewAddress, ReversePlace } from '../orders/types';
import { Button } from './Button';
import { Field } from './Field';
import { CheckIcon, PinIcon } from './icons';
import { MapPicker } from './MapPicker';
import type { MapPoint } from './MapView';

function MapIcon() {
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
    >
      <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  );
}

export type AddressDraft = {
  districtId: string;
  street: string;
  house: string;
  latitude: number | null;
  longitude: number | null;
};

export type AddressProblem = 'DISTRICT_INVALID' | 'ADDRESS_INVALID' | 'HOUSE_REQUIRED';

export const emptyAddress: AddressDraft = {
  districtId: '',
  street: '',
  house: '',
  latitude: null,
  longitude: null,
};

export function addressProblem(draft: AddressDraft): AddressProblem | null {
  if (!draft.districtId) {
    return 'DISTRICT_INVALID';
  }
  if (draft.street.trim().length < 2) {
    return 'ADDRESS_INVALID';
  }
  if (!draft.house.trim()) {
    return 'HOUSE_REQUIRED';
  }
  return null;
}

export function toNewAddress(draft: AddressDraft): NewAddress {
  const { latitude, longitude } = draft;
  return {
    districtId: Number(draft.districtId),
    street: draft.street.trim(),
    house: draft.house.trim(),
    ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
  };
}

const PERMISSION_DENIED = 1;

const POSITION_OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 };

type Locating =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'denied' }
  | { kind: 'failed' }
  | { kind: 'error'; error: unknown }
  | ({ kind: 'found'; latitude: number; longitude: number } & ReversePlace);

function canLocate(): boolean {
  return window.isSecureContext === true && Boolean(navigator.geolocation);
}

export function AddressFields({
  value,
  onChange,
  districts,
  problem,
}: {
  value: AddressDraft;
  onChange: (next: AddressDraft) => void;
  districts: District[] | undefined;
  problem: AddressProblem | null;
}) {
  const t = useT();
  const id = useId();
  const errorId = `${id}-error`;
  const [geo, setGeo] = useState<Locating>({ kind: 'idle' });
  const [locatable] = useState(canLocate);
  const [picking, setPicking] = useState(false);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const attempt = useRef(0);
  const houseRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      attempt.current += 1;
    },
    [],
  );

  const set = (key: 'districtId' | 'street' | 'house') => (event: { target: { value: string } }) =>
    onChange({ ...value, [key]: event.target.value });

  const busy = geo.kind === 'busy';

  const fill = async (latitude: number, longitude: number) => {
    attempt.current += 1;
    const run = attempt.current;
    setGeo({ kind: 'busy' });
    let place: ReversePlace;
    try {
      place = await reversePlace(latitude, longitude);
    } catch (error) {
      if (run === attempt.current) {
        setGeo({ kind: 'error', error });
      }
      return;
    }
    if (run !== attempt.current) {
      return;
    }
    const current = latest.current.value;
    latest.current.onChange({
      ...current,
      districtId: place.districtId === null ? current.districtId : String(place.districtId),
      street: place.street ?? current.street,
      latitude,
      longitude,
    });
    setGeo({
      kind: 'found',
      latitude,
      longitude,
      districtId: place.districtId,
      street: place.street,
      source: place.source ?? 'osm',
    });
    houseRef.current?.focus();
  };

  const locate = () => {
    if (busy) {
      return;
    }
    attempt.current += 1;
    const run = attempt.current;
    setGeo({ kind: 'busy' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (run === attempt.current) {
          void fill(coords.latitude, coords.longitude);
        }
      },
      (error) => {
        if (run === attempt.current) {
          setGeo({ kind: error.code === PERMISSION_DENIED ? 'denied' : 'failed' });
        }
      },
      POSITION_OPTIONS,
    );
  };

  const pick = (point: MapPoint) => {
    setPicking(false);
    void fill(point.latitude, point.longitude);
  };

  const found =
    geo.kind === 'found' && value.latitude === geo.latitude && value.longitude === geo.longitude ? geo : null;
  const foundText = found
    ? [found.districtId === null ? '' : districtName(found.districtId, districts, t), found.street ?? '']
        .filter(Boolean)
        .join(', ')
    : '';
  const geoError =
    geo.kind === 'denied'
      ? t.order.geoDenied
      : geo.kind === 'failed'
        ? t.order.geoFailed
        : geo.kind === 'error'
          ? errorText(geo.error, t)
          : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <div className={`grid gap-2 ${locatable ? 'grid-cols-1 min-[400px]:grid-cols-2' : 'grid-cols-1'}`}>
          {locatable && (
            <Button variant="outline" onClick={locate} busy={busy} aria-busy={busy || undefined}>
              <PinIcon className={busy ? 'motion-safe:animate-pulse' : ''} />
              {busy ? t.order.locating : t.order.locate}
            </Button>
          )}
          <Button variant="outline" onClick={() => setPicking(true)} disabled={busy}>
            <MapIcon />
            {t.order.pickOnMap}
          </Button>
        </div>
          <div role="status" className="flex flex-col gap-1">
            {foundText && (
              <p className="pop m-0 flex items-start gap-2 text-sm leading-snug font-semibold text-ok">
                <CheckIcon size={16} />
                <span>{t.order.located(foundText)}</span>
              </p>
            )}
            {found && found.districtId === null && (
              <p className="m-0 text-sm leading-snug font-medium text-ink">{t.order.pickDistrict}</p>
            )}
            {found && (
              <p className="m-0 text-xs text-muted">
                {found.source === 'yandex' ? t.order.mapCreditYandex : t.order.mapCredit}
              </p>
            )}
          </div>
          {geoError && (
            <p role="alert" className="m-0 text-sm leading-snug font-medium text-error">
              {geoError}
            </p>
          )}
      </div>
      {picking && (
        <MapPicker
          start={
            value.latitude !== null && value.longitude !== null
              ? { latitude: value.latitude, longitude: value.longitude }
              : null
          }
          onPick={pick}
          onClose={() => setPicking(false)}
        />
      )}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${id}-district`}
          className="text-[11px] font-semibold tracking-[0.08em] text-brand-ink uppercase"
        >
          {t.order.district}
        </label>
        <select
          id={`${id}-district`}
          name="districtId"
          value={value.districtId}
          onChange={set('districtId')}
          aria-invalid={problem === 'DISTRICT_INVALID' || undefined}
          aria-describedby={problem === 'DISTRICT_INVALID' ? errorId : undefined}
          className="box-border h-14 w-full rounded-[14px] border border-line-strong bg-surface/75 px-3.5 text-base text-ink outline-none focus:border-brand-ink focus:ring-2 focus:ring-brand/30"
        >
          <option value="">{t.order.districtPlaceholder}</option>
          {districts?.map((district) => (
            <option key={district.id} value={String(district.id)}>
              {districtName(district.id, districts, t)}
            </option>
          ))}
        </select>
      </div>
      <Field
        label={t.order.street}
        name="street"
        value={value.street}
        onChange={set('street')}
        maxLength={120}
        autoComplete="address-line1"
        aria-invalid={problem === 'ADDRESS_INVALID' || undefined}
        describedBy={problem === 'ADDRESS_INVALID' ? errorId : undefined}
      />
      <Field
        ref={houseRef}
        label={t.order.house}
        name="house"
        value={value.house}
        onChange={set('house')}
        maxLength={20}
        inputMode="text"
        required
        aria-invalid={problem === 'HOUSE_REQUIRED' || undefined}
        describedBy={problem === 'HOUSE_REQUIRED' ? errorId : undefined}
      />
      {problem && (
        <p id={errorId} role="alert" className="m-0 text-sm font-medium text-error">
          {t.errors[problem]}
        </p>
      )}
    </div>
  );
}
