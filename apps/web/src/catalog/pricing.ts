import type { Dictionary } from '../i18n';
import type { QuoteStatus } from '../orders/types';
import { formatAmount } from './categories';

export type PriceKind = 'FIXED' | 'FROM' | 'ON_SITE';

export const INSPECTION_FEE = 50000;

export const URGENT_RATE = 0.3;

export type Quote = { kind: PriceKind; base: number; surcharge: number; total: number };

export function urgentSurcharge(base: number): number {
  return Math.round((base * URGENT_RATE) / 1000) * 1000;
}

export function quote(service: { priceKind: PriceKind; amount: number | null }, urgent: boolean): Quote {
  const base = service.priceKind === 'ON_SITE' ? INSPECTION_FEE : (service.amount ?? INSPECTION_FEE);
  const surcharge = urgent ? urgentSurcharge(base) : 0;
  return { kind: service.priceKind, base, surcharge, total: base + surcharge };
}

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
