import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { uz } from '../i18n/uz';
import { INSPECTION_FEE, priceText, quote, shownPriceKind, urgentSurcharge } from './pricing';

describe('pricing', () => {
  it('adds 30% rounded to the nearest thousand for an urgent call', () => {
    expect(urgentSurcharge(60000)).toBe(18000);
    expect(urgentSurcharge(50000)).toBe(15000);
    expect(urgentSurcharge(115000)).toBe(35000);
    expect(urgentSurcharge(105000)).toBe(32000);
  });

  it('quotes a fixed price with and without the urgent surcharge', () => {
    expect(quote({ priceKind: 'FIXED', amount: 60000 }, false)).toEqual({
      kind: 'FIXED',
      base: 60000,
      surcharge: 0,
      total: 60000,
    });
    expect(quote({ priceKind: 'FIXED', amount: 60000 }, true)).toEqual({
      kind: 'FIXED',
      base: 60000,
      surcharge: 18000,
      total: 78000,
    });
  });

  it('quotes the inspection fee for a price set on site', () => {
    expect(INSPECTION_FEE).toBe(50000);
    expect(quote({ priceKind: 'ON_SITE', amount: null }, false).total).toBe(50000);
    expect(quote({ priceKind: 'ON_SITE', amount: null }, true)).toEqual({
      kind: 'ON_SITE',
      base: 50000,
      surcharge: 15000,
      total: 65000,
    });
  });

  it('falls back to the inspection fee like the server when a priced service has no amount', () => {
    expect(quote({ priceKind: 'FIXED', amount: null }, false)).toEqual({
      kind: 'FIXED',
      base: INSPECTION_FEE,
      surcharge: 0,
      total: INSPECTION_FEE,
    });
    expect(quote({ priceKind: 'FROM', amount: null }, true).total).toBe(65000);
  });

  it('keeps a starting price as a starting price', () => {
    expect(quote({ priceKind: 'FROM', amount: 150000 }, true).total).toBe(195000);
    expect(priceText('FROM', 195000, uz).replace(/ /g, ' ')).toBe("195 000 so'mdan");
    expect(priceText('FIXED', 60000, en).replace(/ /g, ' ')).toBe(en.categories.price.fixed('60 000'));
    expect(priceText('ON_SITE', 50000, uz).replace(/ /g, ' ')).toBe("50 000 so'm");
  });

  it('shows an approved quote as an exact price and a declined one as the inspection', () => {
    expect(shownPriceKind('FROM', null)).toBe('FROM');
    expect(shownPriceKind('ON_SITE', 'SENT')).toBe('ON_SITE');
    expect(shownPriceKind('FROM', 'APPROVED')).toBe('FIXED');
    expect(shownPriceKind('ON_SITE', 'APPROVED')).toBe('FIXED');
    expect(shownPriceKind('FROM', 'DECLINED')).toBe('ON_SITE');
  });
});
