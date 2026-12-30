import { isDistrictSlug, type District } from '../catalog/hooks';
import type { Dictionary } from '../i18n';
import type { Address, TimeSlot } from './types';

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const two = (value: number) => String(value).padStart(2, '0');

function tashkentClock(instant: Date): Date {
  return new Date(instant.getTime() + TASHKENT_OFFSET_MS);
}

function parse(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dayMonth(clock: Date, t: Dictionary): string {
  return t.dates.dayMonth(String(clock.getUTCDate()), t.dates.months[clock.getUTCMonth()]);
}

export function formatDate(iso: string, t: Dictionary): string {
  const date = parse(iso);
  if (!date) {
    return '';
  }
  const clock = tashkentClock(date);
  return `${dayMonth(clock, t)}, ${clock.getUTCFullYear()}, ${two(clock.getUTCHours())}:${two(clock.getUTCMinutes())}`;
}

export function formatDay(iso: string, t: Dictionary): string {
  const date = parse(iso);
  if (!date) {
    return '';
  }
  const clock = tashkentClock(date);
  return `${dayMonth(clock, t)}, ${clock.getUTCFullYear()}`;
}

export function formatDayMonth(iso: string, t: Dictionary): string {
  const date = parse(iso);
  return date ? dayMonth(tashkentClock(date), t) : '';
}

export function formatTime(iso: string): string {
  const date = parse(iso);
  if (!date) {
    return '';
  }
  const clock = tashkentClock(date);
  return `${two(clock.getUTCHours())}:${two(clock.getUTCMinutes())}`;
}

export function formatPhone(phone: string): string {
  const match = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return match ? `+998 ${match[1]} ${match[2]} ${match[3]} ${match[4]}` : phone;
}

export function districtName(id: number, districts: District[] | undefined, t: Dictionary): string {
  const slug = districts?.find((district) => district.id === id)?.slug;
  if (!slug) {
    return '';
  }
  return isDistrictSlug(slug) ? t.districts[slug] : slug;
}

export function addressLine(address: Address, districts: District[] | undefined, t: Dictionary): string {
  return [
    districtName(address.districtId, districts, t),
    address.street,
    address.house,
    address.apartment ? t.order.apartmentShort(address.apartment) : '',
    address.landmark ?? '',
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
}

export function mapLink(latitude: number, longitude: number): string {
  return `https://yandex.uz/maps/?pt=${longitude},${latitude}&z=18&l=map`;
}

export function initialsOf(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

export const VISIT_HOURS = [8, 10, 12, 14, 16, 18, 20] as const;

export const VISIT_DAY_END_HOUR = 21;

export function windowEnd(startHour: number): number {
  return startHour >= VISIT_DAY_END_HOUR ? startHour + 2 : Math.min(startHour + 2, VISIT_DAY_END_HOUR);
}

function dayNumber(clock: Date): number {
  return Math.floor(clock.getTime() / DAY_MS);
}

export function tashkentDay(now: Date, offset: number): string {
  return new Date((dayNumber(tashkentClock(now)) + offset) * DAY_MS).toISOString().slice(0, 10);
}

export function shortDate(day: string, t: Dictionary): string {
  const date = parse(`${day}T00:00:00.000Z`);
  return date ? dayMonth(date, t) : '';
}

export function weekdayOf(day: string, t: Dictionary): string {
  const date = parse(`${day}T00:00:00.000Z`);
  return date ? t.dates.weekdays[date.getUTCDay()] : '';
}

const hourText = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

export function windowText(startHour: number): string {
  return `${hourText(startHour)}–${hourText(windowEnd(startHour))}`;
}

export function visitWindows(offset: number, now: Date): number[] {
  if (offset > 0) {
    return [...VISIT_HOURS];
  }
  const clock = tashkentClock(now);
  const minutes = clock.getUTCHours() * 60 + clock.getUTCMinutes();
  return VISIT_HOURS.filter((hour) => windowEnd(hour) * 60 > minutes);
}

export function visitLabel(
  order: { timeSlot: TimeSlot; visitStart: string | null },
  t: Dictionary,
  now: Date,
): string {
  if (order.timeSlot !== 'SCHEDULED') {
    return t.order.slots[order.timeSlot];
  }
  const start = order.visitStart ? new Date(order.visitStart) : null;
  if (!start || Number.isNaN(start.getTime())) {
    return '';
  }
  const clock = tashkentClock(start);
  const days = dayNumber(clock) - dayNumber(tashkentClock(now));
  const date = clock.toISOString().slice(0, 10);
  const day =
    days === 0
      ? t.order.slots.TODAY
      : days === 1
        ? t.order.slots.TOMORROW
        : `${weekdayOf(date, t)}, ${shortDate(date, t)}`;
  return `${day}, ${windowText(clock.getUTCHours())}`;
}
