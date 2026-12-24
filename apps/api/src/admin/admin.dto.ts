import { OrderStatus, PriceKind, ServiceCategory } from '@prisma/client';
import { parseFullName, parsePhone } from '../auth/auth.dto';
import { httpError } from '../common/http-errors';
import { asRecord, isDbId } from '../common/parse';
import { parseAbout, parseCategories, parseDistrictIds } from '../master/master.dto';
import { masterError } from '../master/master.errors';
import { orderError } from '../orders/order.errors';

const ORDER_STATUSES: readonly OrderStatus[] = Object.values(OrderStatus);
const PRICE_KINDS: readonly PriceKind[] = Object.values(PriceKind);
const AMOUNT_MIN = 1000;
const AMOUNT_MAX = 50_000_000;
const AMOUNT_STEP = 1000;
const QUERY_MAX = 50;
const SUBSCRIPTION_AMOUNT_MAX = 10_000_000;

export type PriceInput = { priceKind: PriceKind; amount: number | null; active: boolean };
export type MasterInput = {
  fullName: string;
  phone: string;
  categories: ServiceCategory[];
  districtIds: number[];
  about: string;
};
export type MasterPatch = { fullName?: string; categories?: ServiceCategory[] };

export function parseOrderStatus(value: unknown): OrderStatus | null {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !(ORDER_STATUSES as readonly string[]).includes(value))
    throw httpError('BAD_REQUEST');
  return value as OrderStatus;
}

export const ORDER_GROUPS = ['waiting', 'new', 'active', 'done', 'cancelled'] as const;
export type OrderGroup = (typeof ORDER_GROUPS)[number];

export function parseOrderGroup(value: unknown): OrderGroup | null {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !(ORDER_GROUPS as readonly string[]).includes(value))
    throw httpError('BAD_REQUEST');
  return value as OrderGroup;
}

export type ListedRole = 'CUSTOMER' | 'MASTER';

export function parseUserRole(value: unknown): ListedRole | null {
  if (value === undefined) return null;
  if (value !== 'CUSTOMER' && value !== 'MASTER') throw httpError('BAD_REQUEST');
  return value;
}

export function parseWaiting(value: unknown): boolean {
  if (value === undefined) return false;
  if (value === '1') return true;
  throw httpError('BAD_REQUEST');
}

export function parseMasterId(body: unknown): number {
  const masterId = asRecord(body).masterId;
  if (!isDbId(masterId)) throw httpError('BAD_REQUEST');
  return masterId;
}

export function parseSubscriptionAmount(body: unknown): number {
  const amount = asRecord(body).amount;
  if (
    typeof amount !== 'number' ||
    !Number.isInteger(amount) ||
    amount < 0 ||
    amount > SUBSCRIPTION_AMOUNT_MAX
  )
    throw masterError('SUBSCRIPTION_AMOUNT_INVALID');
  return amount;
}

function isAmount(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= AMOUNT_MIN &&
    value <= AMOUNT_MAX &&
    value % AMOUNT_STEP === 0
  );
}

export function parsePrice(body: unknown): PriceInput {
  const raw = asRecord(body);
  const { priceKind, amount, active } = raw;
  if (typeof priceKind !== 'string' || !(PRICE_KINDS as readonly string[]).includes(priceKind))
    throw orderError('PRICE_INVALID');
  if (typeof active !== 'boolean') throw orderError('PRICE_INVALID');
  if (priceKind === 'ON_SITE') {
    if (amount !== null) throw orderError('PRICE_INVALID');
    return { priceKind, amount: null, active };
  }
  if (!isAmount(amount)) throw orderError('PRICE_INVALID');
  return { priceKind: priceKind as PriceKind, amount, active };
}

export function parseUserQuery(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value !== 'string') throw httpError('BAD_REQUEST');
  const trimmed = value.trim();
  if (trimmed.length > QUERY_MAX) throw httpError('BAD_REQUEST');
  return trimmed;
}

export function requireChecks(body: unknown): void {
  const checks = asRecord(asRecord(body).checks);
  if (checks.passport !== true || checks.skill !== true || checks.contract !== true) {
    throw masterError('CHECKS_REQUIRED');
  }
}

export function parseNewMaster(body: unknown): MasterInput {
  const raw = asRecord(body);
  const input = {
    fullName: parseFullName(raw.fullName),
    phone: parsePhone(raw.phone),
    categories: parseCategories(raw.categories),
    districtIds: parseDistrictIds(raw.districtIds),
    about: parseAbout(raw.about),
  };
  requireChecks(raw);
  return input;
}

export function parseMasterPatch(body: unknown): MasterPatch {
  const raw = asRecord(body);
  return {
    ...(raw.fullName === undefined ? {} : { fullName: parseFullName(raw.fullName) }),
    ...(raw.categories === undefined ? {} : { categories: parseCategories(raw.categories) }),
  };
}
