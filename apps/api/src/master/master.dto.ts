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
import { MasterErrorCode, masterError } from './master.errors';

export const CATEGORIES: readonly ServiceCategory[] = ['elektr', 'santexnika', 'kafel'];
const DISTRICTS_MAX = 12;
const ABOUT_MAX = 500;
const ETA_MIN = 5;
const ETA_MAX = 180;
const NOTE_MAX = 500;
const MATERIALS_MAX = 100_000_000;
const REASON_MIN = 3;
const REASON_MAX = 300;
const QUOTE_MIN = 1_000;
const QUOTE_MAX = 50_000_000;
const QUOTE_STEP = 1_000;
const QUOTE_NOTE_MIN = 3;
const QUOTE_NOTE_MAX = 300;

export type ProfileInput = { districtIds: number[]; about: string };
export type Location = { latitude: number; longitude: number } | null;
export type FinishInput = { note: string | null; materialsAmount: number | null };
export type QuoteInput = { amount: number; note: string };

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
  return { districtIds: parseDistrictIds(raw.districtIds), about: parseAbout(raw.about) };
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

export function parseEta(body: unknown): number {
  const eta = asRecord(body).etaMinutes;
  if (typeof eta !== 'number' || !Number.isInteger(eta) || eta < ETA_MIN || eta > ETA_MAX) {
    throw masterError('ETA_INVALID');
  }
  return eta;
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

export function parseFinish(body: unknown): FinishInput {
  const raw = asRecord(body);
  return { note: parseNote(raw.note), materialsAmount: parseMaterials(raw.materialsAmount) };
}

export function parseDeclineReason(body: unknown): string | null {
  const reason = asRecord(body).reason;
  if (!isPresent(reason)) return null;
  if (!isText(reason)) throw httpError('BAD_REQUEST');
  const trimmed = reason.trim();
  if (trimmed.length > REASON_MAX) throw httpError('BAD_REQUEST');
  return trimmed === '' ? null : trimmed;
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

export function parseQuote(body: unknown): QuoteInput {
  const raw = asRecord(body);
  const amount = raw.amount;
  if (
    typeof amount !== 'number' ||
    !Number.isInteger(amount) ||
    amount < QUOTE_MIN ||
    amount > QUOTE_MAX ||
    amount % QUOTE_STEP !== 0
  ) {
    throw masterError('QUOTE_INVALID');
  }
  const note = isText(raw.note) ? raw.note.trim() : '';
  if (note.length < QUOTE_NOTE_MIN || note.length > QUOTE_NOTE_MAX) throw masterError('QUOTE_INVALID');
  return { amount, note };
}
