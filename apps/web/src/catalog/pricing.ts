import type { Dictionary } from '../i18n';
import type { QuoteStatus } from '../orders/types';
import { formatAmount } from './categories';

export type PriceKind = 'FIXED' | 'FROM' | 'ON_SITE';

export type Quote = { kind: PriceKind; base: number; surcharge: number; total: number };

export function priceText(kind: PriceKind, amount: number, t: Dictionary): string {
  const text = formatAmount(amount);
  return kind === 'FROM' ? t.categories.price.from(text) : t.categories.price.fixed(text);
}

export function shownPriceKind(kind: PriceKind, quoteStatus: QuoteStatus | null): PriceKind {
  if (quoteStatus === 'APPROVED') {
    return 'FIXED';
  }
  if (quoteStatus === 'DECLINED') {
    return 'ON_SITE';
  }
  return kind;
}
