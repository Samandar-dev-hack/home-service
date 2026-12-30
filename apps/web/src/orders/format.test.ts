import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../i18n/en';
import { ru } from '../i18n/ru';
import { uz } from '../i18n/uz';
import {
  formatDate,
  formatDay,
  formatTime,
  shortDate,
  tashkentDay,
  visitLabel,
  visitWindows,
  windowText,
} from './format';

const iso = '2026-12-16T09:05:00.000Z';

const now = new Date('2026-12-17T09:30:00.000Z');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('order dates', () => {
  it('writes the date and Tashkent time with the month in the chosen language', () => {
    expect(formatDate(iso, uz)).toBe('16-dek, 2026, 14:05');
    expect(formatDate(iso, ru)).toBe('16 дек, 2026, 14:05');
    expect(formatDate(iso, en)).toBe('Dec 16, 2026, 14:05');
  });

  it('writes the Tashkent day without the time', () => {
    expect(formatDay(iso, uz)).toBe('16-dek, 2026');
    expect(formatDay('2026-12-16T20:30:00.000Z', en)).toBe('Dec 17, 2026');
    expect(formatDay('nonsense', uz)).toBe('');
  });

  it('writes the Tashkent time on a 24-hour clock', () => {
    expect(formatTime(iso)).toBe('14:05');
    expect(formatTime('2026-12-16T19:30:00.000Z')).toBe('00:30');
  });

  it('writes nothing for a broken date', () => {
    expect(formatDate('nonsense', uz)).toBe('');
    expect(formatTime('nonsense')).toBe('');
  });

  it("does not depend on the browser's own month names, which some phones lack for Uzbek", () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no locale data');
    });
    expect(shortDate('2026-12-19', uz)).toBe('19-dek');
    expect(formatDate(iso, uz)).toBe('16-dek, 2026, 14:05');
    expect(formatTime(iso)).toBe('14:05');
  });
});

describe('visit days and windows in Tashkent time', () => {
  it('counts days from the Tashkent date, not the UTC one', () => {
    const lateEvening = new Date('2026-12-16T20:00:00.000Z');
    expect(tashkentDay(lateEvening, 0)).toBe('2026-12-17');
    expect(tashkentDay(lateEvening, 2)).toBe('2026-12-19');
    expect(tashkentDay(new Date('2026-12-31T10:00:00.000Z'), 1)).toBe('2027-01-01');
  });

  it('writes a short date in the chosen language', () => {
    expect(shortDate('2026-12-19', uz)).toBe('19-dek');
    expect(shortDate('2026-12-19', ru)).toBe('19 дек');
    expect(shortDate('2027-01-01', en)).toBe('Jan 1');
  });

  it('writes a two-hour window, the last one ending at nine in the evening', () => {
    expect(windowText(8)).toBe('08:00–10:00');
    expect(windowText(20)).toBe('20:00–21:00');
    expect(windowText(22)).toBe('22:00–24:00');
  });

  it('hides only the windows of today that are already over', () => {
    expect(visitWindows(0, now)).toEqual([14, 16, 18, 20]);
    expect(visitWindows(1, now)).toEqual([8, 10, 12, 14, 16, 18, 20]);
    expect(visitWindows(2, now)).toHaveLength(7);
    expect(visitWindows(0, new Date('2026-12-17T05:00:00.000Z'))).toEqual([10, 12, 14, 16, 18, 20]);
    expect(visitWindows(0, new Date('2026-12-17T15:59:00.000Z'))).toEqual([20]);
    expect(visitWindows(0, new Date('2026-12-17T16:00:00.000Z'))).toEqual([]);
  });
});

describe('visit label', () => {
  const scheduled = (visitStart: string) => ({ timeSlot: 'SCHEDULED' as const, visitStart });

  it('says "Tezroq" for as soon as possible', () => {
    expect(visitLabel({ timeSlot: 'ASAP', visitStart: null }, uz, now)).toBe('Tezroq');
  });

  it('names today and tomorrow with the window', () => {
    expect(visitLabel(scheduled('2026-12-17T09:00:00.000Z'), uz, now)).toBe('Bugun, 14:00–16:00');
    expect(visitLabel(scheduled('2026-12-18T03:00:00.000Z'), uz, now)).toBe('Ertaga, 08:00–10:00');
    expect(visitLabel(scheduled('2026-12-17T17:00:00.000Z'), uz, now)).toBe('Bugun, 22:00–24:00');
  });

  it('writes the date for a later day in the chosen language', () => {
    expect(visitLabel(scheduled('2026-12-19T15:00:00.000Z'), uz, now)).toBe('Shanba, 19-dek, 20:00–21:00');
    expect(visitLabel(scheduled('2026-12-19T15:00:00.000Z'), ru, now)).toBe('Суббота, 19 дек, 20:00–21:00');
    expect(visitLabel(scheduled('2026-12-18T03:00:00.000Z'), en, now)).toBe('Tomorrow, 08:00–10:00');
  });

  it('names the weekday for every day after tomorrow, up to a week ahead', () => {
    expect(visitLabel(scheduled('2026-12-23T05:00:00.000Z'), uz, now)).toBe(
      'Chorshanba, 23-dek, 10:00–12:00',
    );
    expect(visitLabel(scheduled('2026-12-20T05:00:00.000Z'), en, now)).toBe('Sunday, Dec 20, 10:00–12:00');
    expect(visitLabel(scheduled('2026-12-16T05:00:00.000Z'), uz, now)).toBe(
      'Chorshanba, 16-dek, 10:00–12:00',
    );
  });

  it('uses the Tashkent day when UTC is still on the day before', () => {
    const lateEvening = new Date('2026-12-16T20:00:00.000Z');
    expect(visitLabel(scheduled('2026-12-16T19:00:00.000Z'), uz, lateEvening)).toBe('Bugun, 00:00–02:00');
  });

  it('keeps the old labels of orders made before windows existed', () => {
    expect(visitLabel({ timeSlot: 'TODAY', visitStart: null }, uz, now)).toBe('Bugun');
    expect(visitLabel({ timeSlot: 'TOMORROW', visitStart: null }, ru, now)).toBe('Завтра');
  });
});
