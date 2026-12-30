import { TimeSlot } from '@prisma/client';
import { AddressInput, parseAddress } from '../addresses/address.dto';
import { httpError } from '../common/http-errors';
import { asRecord, isDbId, isPresent, isText } from '../common/parse';
import { authError } from '../auth/auth.errors';
import { normalizePhone } from '../auth/phone';
import { orderError } from './order.errors';

const DESCRIPTION_MAX = 1000;
const SERVICE_KEY_MAX = 64;
const CLIENT_KEY_MIN = 8;
const CLIENT_KEY_MAX = 64;
const REASON_MIN = 3;
const REASON_MAX = 300;
const TIME_SLOTS: readonly TimeSlot[] = ['ASAP', 'TODAY', 'TOMORROW', 'SCHEDULED'];
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const TASHKENT_OFFSET_MS = 5 * HOUR_MS;
const VISIT_WINDOW_HOURS = 2;
const VISIT_FIRST_START_HOUR = 8;
const VISIT_LAST_START_HOUR = 20;
const VISIT_DAY_END_HOUR = 21;
const VISIT_DAYS_AHEAD = 6;
const VISIT_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type PlaceInput =
  | { kind: 'saved'; addressId: number }
  | { kind: 'new'; address: AddressInput; save: boolean };

export type OrderInput = {
  serviceKey: string;
  description: string;
  urgent: boolean;
  timeSlot: TimeSlot;
  visitStart: Date | null;
  clientKey: string;
  phone: string | null;
  place: PlaceInput;
};

function isTimeSlot(value: unknown): value is TimeSlot {
  return typeof value === 'string' && (TIME_SLOTS as readonly string[]).includes(value);
}

function parseVisitDay(value: unknown): number | null {
  const match = typeof value === 'string' ? VISIT_DATE.exec(value) : null;
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const midnight = Date.UTC(year, month - 1, day);
  const check = new Date(midnight);
  const real =
    check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  return real ? midnight : null;
}

function isWindowStart(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= VISIT_FIRST_START_HOUR &&
    value <= VISIT_LAST_START_HOUR &&
    value % VISIT_WINDOW_HOURS === 0
  );
}

function parseVisitStart(value: unknown, now: Date): Date {
  const { date, startHour } = asRecord(value);
  const day = parseVisitDay(date);
  if (day === null || !isWindowStart(startHour)) throw orderError('TIME_INVALID');
  const today = Math.floor((now.getTime() + TASHKENT_OFFSET_MS) / DAY_MS) * DAY_MS;
  if (day < today || day > today + VISIT_DAYS_AHEAD * DAY_MS) throw orderError('TIME_INVALID');
  const start = day + startHour * HOUR_MS - TASHKENT_OFFSET_MS;
  const end = day + Math.min(startHour + VISIT_WINDOW_HOURS, VISIT_DAY_END_HOUR) * HOUR_MS - TASHKENT_OFFSET_MS;
  if (end <= now.getTime()) throw orderError('TIME_INVALID');
  return new Date(start);
}

function parseDescription(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (!isText(value)) throw httpError('BAD_REQUEST');
  const trimmed = value.trim();
  if (trimmed.length > DESCRIPTION_MAX) throw orderError('DESCRIPTION_LONG');
  return trimmed;
}

function parsePhone(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  const normalized = isText(value) ? normalizePhone(value) : null;
  if (normalized === null) throw authError('PHONE_INVALID');
  return normalized;
}

function parsePlace(raw: Record<string, unknown>): PlaceInput {
  const hasId = isPresent(raw.addressId);
  const hasNew = isPresent(raw.address);
  if (hasId === hasNew) throw orderError('ADDRESS_INVALID');
  if (hasId) {
    if (!isDbId(raw.addressId)) throw orderError('ADDRESS_INVALID');
    return { kind: 'saved', addressId: raw.addressId };
  }
  if (typeof raw.address !== 'object' || Array.isArray(raw.address)) throw orderError('ADDRESS_INVALID');
  const save = asRecord(raw.address).save ?? false;
  if (typeof save !== 'boolean') throw orderError('ADDRESS_INVALID');
  return { kind: 'new', address: parseAddress(raw.address), save };
}

export function parseOrder(body: unknown, now: Date): OrderInput {
  const raw = asRecord(body);
  const serviceKey = raw.serviceKey;
  if (!isText(serviceKey) || serviceKey === '' || serviceKey.length > SERVICE_KEY_MAX) {
    throw orderError('SERVICE_INVALID');
  }
  const description = parseDescription(raw.description);
  const urgent = raw.urgent ?? false;
  if (typeof urgent !== 'boolean') throw httpError('BAD_REQUEST');
  const timeSlot = urgent ? 'ASAP' : raw.timeSlot;
  if (!isTimeSlot(timeSlot)) throw orderError('TIME_INVALID');
  const visitStart = timeSlot === 'SCHEDULED' ? parseVisitStart(raw.visit, now) : null;
  const clientKey = raw.clientKey;
  if (!isText(clientKey) || clientKey.length < CLIENT_KEY_MIN || clientKey.length > CLIENT_KEY_MAX) {
    throw httpError('BAD_REQUEST');
  }
  const phone = parsePhone(raw.phone);
  return {
    serviceKey,
    description,
    urgent,
    timeSlot,
    visitStart,
    clientKey,
    phone,
    place: parsePlace(raw),
  };
}

export function parseCancelReason(body: unknown): string {
  const reason = asRecord(body).reason;
  const trimmed = isText(reason) ? reason.trim() : '';
  if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX) throw orderError('CANCEL_REASON_REQUIRED');
  return trimmed;
}

const PAID_AMOUNT_MAX = 100_000_000;

export function parsePaidAmount(body: unknown): number | null {
  const { paidAmount } = asRecord(body);
  if (!isPresent(paidAmount)) return null;
  if (
    typeof paidAmount !== 'number' ||
    !Number.isInteger(paidAmount) ||
    paidAmount < 0 ||
    paidAmount > PAID_AMOUNT_MAX
  ) {
    throw orderError('PAID_AMOUNT_INVALID');
  }
  return paidAmount;
}

const STARS_MIN = 1;
const STARS_MAX = 5;
const REVIEW_COMMENT_MAX = 300;
const COMPLAINT_MIN = 5;
const COMPLAINT_MAX = 500;
const WARRANTY_MIN = 5;
const WARRANTY_MAX = 300;
const MESSAGE_MIN = 1;
const MESSAGE_MAX = 1000;

export type ReviewInput = { stars: number; comment: string | null };

export function parseReview(body: unknown): ReviewInput {
  const { stars, comment } = asRecord(body);
  if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < STARS_MIN || stars > STARS_MAX) {
    throw orderError('REVIEW_INVALID');
  }
  if (!isPresent(comment)) return { stars, comment: null };
  if (!isText(comment)) throw orderError('REVIEW_INVALID');
  const trimmed = comment.trim();
  if (trimmed.length > REVIEW_COMMENT_MAX) throw orderError('REVIEW_INVALID');
  return { stars, comment: trimmed === '' ? null : trimmed };
}

function boundedText(body: unknown, min: number, max: number): string | null {
  const text = asRecord(body).text;
  const trimmed = isText(text) ? text.trim() : '';
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
}

export function parseComplaint(body: unknown): string {
  const text = boundedText(body, COMPLAINT_MIN, COMPLAINT_MAX);
  if (text === null) throw orderError('COMPLAINT_INVALID');
  return text;
}

export function parseWarranty(body: unknown): string {
  const text = boundedText(body, WARRANTY_MIN, WARRANTY_MAX);
  if (text === null) throw orderError('WARRANTY_INVALID');
  return text;
}

export function parseMessage(body: unknown): string {
  const text = boundedText(body, MESSAGE_MIN, MESSAGE_MAX);
  if (text === null) throw orderError('MESSAGE_INVALID');
  return text;
}
