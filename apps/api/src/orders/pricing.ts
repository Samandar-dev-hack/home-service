import { PriceKind } from '@prisma/client';

export const INSPECTION_FEE = 50_000;

export type Price = { baseAmount: number; surcharge: number; total: number };

export function priceOrder(kind: PriceKind, amount: number | null): Price {
  const baseAmount = kind === 'ON_SITE' || amount === null ? INSPECTION_FEE : amount;
  return { baseAmount, surcharge: 0, total: baseAmount };
}
