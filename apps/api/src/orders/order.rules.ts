import { OrderStatus } from '@prisma/client';

export const REVIEW_DAYS = 14;
export const WARRANTY_DAYS = 30;
export const COMPLAINT_DAYS = 30;
export const LOW_RATING_MAX = 3;
const DAY_MS = 24 * 3_600_000;

export const FINAL_STATUSES: readonly OrderStatus[] = ['CONFIRMED', 'CANCELLED'];
const BEFORE_MASTER: readonly OrderStatus[] = ['NEW', 'ASSIGNED'];

export function daysAfter(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

type Confirmable = { status: OrderStatus; confirmedAt: Date | null };

export function reviewOpen(order: Confirmable, now: Date): boolean {
  return (
    order.status === 'CONFIRMED' &&
    order.confirmedAt !== null &&
    now < daysAfter(order.confirmedAt, REVIEW_DAYS)
  );
}

export function warrantyUntil(order: Confirmable & { warrantyOfId: number | null }): Date | null {
  if (order.status !== 'CONFIRMED' || order.confirmedAt === null || order.warrantyOfId !== null) return null;
  return daysAfter(order.confirmedAt, WARRANTY_DAYS);
}

export function complaintAllowed(
  order: { status: OrderStatus; masterId: number | null; createdAt: Date },
  now: Date,
): boolean {
  return (
    order.masterId !== null &&
    !BEFORE_MASTER.includes(order.status) &&
    order.createdAt > daysBefore(now, COMPLAINT_DAYS)
  );
}
