import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { uz } from '../i18n/uz';
import { priceText, shownPriceKind } from './pricing';

describe('pricing', () => {
  it('keeps a starting price as a starting price', () => {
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
