import { ServiceCategory } from '@prisma/client';
import { httpError } from '../common/http-errors';
import {
  LATITUDE_MAX,
  LONGITUDE_MAX,
  asRecord,
  isDbId,
  isPresent,
  isText,
  parseQueryCoordinate,
} from '../common/parse';
import { isHome } from '../catalog/regions';
import { MasterErrorCode, masterError } from './master.errors';

export const CATEGORIES: readonly ServiceCategory[] = ['elektr', 'santexnika', 'kafel', 'eshik', 'dezinfeksiya', 'mebel', 'malyarka'];
const DISTRICTS_MAX = 12;
const ABOUT_MAX = 500;
const HOME_ADDRESS_MIN = 3;
const HOME_ADDRESS_MAX = 200;
const NOTE_MAX = 500;
const MATERIALS_MAX = 100_000_000;
const REASON_MIN = 3;
const REASON_MAX = 300;
const QUOTE_MIN = 1_000;
const QUOTE_MAX = 50_000_000;
const QUOTE_STEP = 1_000;

export type ProfileInput = { districtIds: number[]; about: string };
export type ApplicationInput = ProfileInput & {
  categories: ServiceCategory[];
  homeRegion: string;
  homeDistrict: string;
  homeAddress: string;
};
export type Location = { latitude: number; longitude: number } | null;
export type FinishInput = { note: string | null; materialsAmount: number | null; amount: number | null };

function isCategory(value: unknown): value is ServiceCategory {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

export function parseCategories(value: unknown): ServiceCategory[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > CATEGORIES.length) {
    throw masterError('CATEGORY_INVALID');
  }
  if (!value.every(isCategory) || new Set(value).size !== value.length) throw masterError('CATEGORY_INVALID');
  return CATEGORIES.filter((category) => value.includes(category));
}

export function parseDistrictIds(value: unknown): number[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > DISTRICTS_MAX) {
    throw masterError('DISTRICTS_INVALID');
  }
  if (!value.every(isDbId) || new Set(value).size !== value.length) throw masterError('DISTRICTS_INVALID');
  return [...value].sort((a, b) => a - b);
}

export function parseAbout(value: unknown): string {
  if (!isPresent(value)) return '';
  if (!isText(value)) throw httpError('BAD_REQUEST');
  const trimmed = value.trim();
  if (trimmed.length > ABOUT_MAX) throw httpError('BAD_REQUEST');
  return trimmed;
}

export function parseProfile(body: unknown): ProfileInput {
  const raw = asRecord(body);
  return {
    districtIds: parseDistrictIds(raw.districtIds),
    about: parseAbout(raw.about),
  };
}

export function parseApplication(body: unknown): ApplicationInput {
  const raw = asRecord(body);
  const categories = parseCategories(raw.categories);
  if (!isHome(raw.homeRegion, raw.homeDistrict)) throw masterError('HOME_INVALID');
  if (!isText(raw.homeAddress)) throw masterError('HOME_INVALID');
  const homeAddress = raw.homeAddress.trim();
  if (homeAddress.length < HOME_ADDRESS_MIN || homeAddress.length > HOME_ADDRESS_MAX) {
    throw masterError('HOME_INVALID');
  }
  return {
    categories,
    homeRegion: raw.homeRegion as string,
    homeDistrict: raw.homeDistrict as string,
    homeAddress,
    ...parseProfile(body),
  };
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === '';
}

export function parseLocation(lat: unknown, lon: unknown): Location {
  if (isBlank(lat) && isBlank(lon)) return null;
  return {
    latitude: parseQueryCoordinate(lat, LATITUDE_MAX),
    longitude: parseQueryCoordinate(lon, LONGITUDE_MAX),
  };
}

function parseNote(value: unknown): string | null {
  if (!isPresent(value)) return null;
  if (!isText(value)) throw httpError('BAD_REQUEST');
  const trimmed = value.trim();
  if (trimmed.length > NOTE_MAX) throw httpError('BAD_REQUEST');
  return trimmed === '' ? null : trimmed;
}

function parseMaterials(value: unknown): number | null {
  if (!isPresent(value)) return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MATERIALS_MAX) {
    throw masterError('MATERIALS_INVALID');
  }
  return value;
}

function parseFinalAmount(value: unknown): number | null {
  if (!isPresent(value)) return null;
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < QUOTE_MIN ||
    value > QUOTE_MAX ||
    value % QUOTE_STEP !== 0
  ) {
    throw masterError('QUOTE_INVALID');
  }
  return value;
}

export function parseFinish(body: unknown): FinishInput {
  const raw = asRecord(body);
  return {
    note: parseNote(raw.note),
    materialsAmount: parseMaterials(raw.materialsAmount),
    amount: parseFinalAmount(raw.amount),
  };
}

function parseReason(body: unknown, code: MasterErrorCode): string {
  const reason = asRecord(body).reason;
  const trimmed = isText(reason) ? reason.trim() : '';
  if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX) throw masterError(code);
  return trimmed;
}

export function parseReleaseReason(body: unknown): string {
  return parseReason(body, 'RELEASE_REASON_REQUIRED');
}

export function parseSuspendReason(body: unknown): string {
  return parseReason(body, 'REASON_INVALID');
}
