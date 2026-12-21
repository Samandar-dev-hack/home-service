import { Injectable } from '@nestjs/common';
import { asRecord } from '../common/parse';

export type GeoAddress = Record<string, string>;
export type GeoSource = 'osm' | 'yandex';

export interface Geocoder {
  readonly source: GeoSource;
  reverse(lat: number, lon: number): Promise<GeoAddress>;
}

export const GEOCODER = Symbol('GEOCODER');

const DEFAULT_URL = 'https://nominatim.openstreetmap.org';
const YANDEX_URL = 'https://geocode-maps.yandex.ru';
const USER_AGENT = 'HomeService/0.1 (+https://github.com/Samandar-dev-hack/home-service)';
const TIMEOUT_MS = 6000;
const MIN_GAP_MS = 1000;
const MAX_WAITING = 5;

let queue: Promise<unknown> = Promise.resolve();
let lastSentAt = 0;
let waiting = 0;

function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  if (waiting >= MAX_WAITING) return Promise.reject(new Error('Geocoder queue is full'));
  waiting += 1;
  const run = queue.then(async () => {
    waiting -= 1;
    const wait = lastSentAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastSentAt = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

function textParts(value: unknown): GeoAddress {
  const parts: GeoAddress = {};
  for (const [key, part] of Object.entries(asRecord(value))) {
    if (typeof part === 'string') parts[key] = part;
  }
  return parts;
}

@Injectable()
export class NominatimGeocoder implements Geocoder {
  readonly source = 'osm' as const;

  reverse(lat: number, lon: number): Promise<GeoAddress> {
    return oneAtATime(async () => {
      const params = new URLSearchParams({
        format: 'jsonv2',
        lat: String(lat),
        lon: String(lon),
        zoom: '18',
        addressdetails: '1',
        'accept-language': 'uz',
      });
      const res = await fetch(`${process.env.GEOCODER_URL ?? DEFAULT_URL}/reverse?${params}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status !== 200) throw new Error(`Geocoder answered ${res.status}`);
      const body: unknown = await res.json();
      return textParts(asRecord(body).address);
    });
  }
}

type YandexComponent = { kind: string; name: string };

function yandexComponents(body: unknown): YandexComponent[] {
  const collection = asRecord(asRecord(asRecord(body).response).GeoObjectCollection);
  const members = Array.isArray(collection.featureMember) ? collection.featureMember : [];
  const geoObject = asRecord(asRecord(members[0]).GeoObject);
  const meta = asRecord(asRecord(geoObject.metaDataProperty).GeocoderMetaData);
  const components = asRecord(meta.Address).Components;
  if (!Array.isArray(components)) return [];
  return components
    .map((part) => asRecord(part))
    .filter(
      (part): part is { kind: string; name: string } =>
        typeof part.kind === 'string' && typeof part.name === 'string',
    )
    .map(({ kind, name }) => ({ kind, name }));
}

export function yandexAddress(body: unknown): GeoAddress {
  const components = yandexComponents(body);
  const districts = components.filter((part) => part.kind === 'district').map((part) => part.name);
  const street = components.find((part) => part.kind === 'street')?.name;
  const address: GeoAddress = {};
  if (districts[0]) address.district = districts[0];
  if (districts[1]) address.suburb = districts[1];
  if (street) address.road = street;
  else if (districts[1]) address.locality = districts[1];
  return address;
}

export class YandexGeocoder implements Geocoder {
  readonly source = 'yandex' as const;

  constructor(private readonly apiKey: string) {}

  async reverse(lat: number, lon: number): Promise<GeoAddress> {
    const params = new URLSearchParams({
      apikey: this.apiKey,
      geocode: `${lon},${lat}`,
      format: 'json',
      lang: 'ru_RU',
      kind: 'house',
      results: '1',
    });
    const res = await fetch(`${process.env.YANDEX_GEOCODER_URL ?? YANDEX_URL}/1.x/?${params}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status !== 200) throw new Error(`Yandex geocoder answered ${res.status}`);
    return yandexAddress(await res.json());
  }
}

export function chooseGeocoder(): Geocoder {
  const key = process.env.YANDEX_GEOCODER_KEY?.trim();
  return key ? new YandexGeocoder(key) : new NominatimGeocoder();
}
