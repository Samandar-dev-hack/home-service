import { Prisma, PriceKind } from '@prisma/client';

export const INSPECTION_FEE = 50_000;
const URGENT_PERCENT = 30;
const ROUND_TO = 1_000;

export type Price = { baseAmount: number; surcharge: number; total: number };

export function priceOrder(kind: PriceKind, amount: number | null, urgent: boolean): Price {
  const baseAmount = kind === 'ON_SITE' || amount === null ? INSPECTION_FEE : amount;
  const surcharge = urgent ? Math.round((baseAmount * URGENT_PERCENT) / (100 * ROUND_TO)) * ROUND_TO : 0;
  return { baseAmount, surcharge, total: baseAmount + surcharge };
}

export const PLATFORM_PERCENT = 15;

export function platformFee(workAmount: number): number {
  return Math.round((workAmount * PLATFORM_PERCENT) / (100 * ROUND_TO)) * ROUND_TO;
}

export const FEE_WHERE = {
  status: 'CONFIRMED',
  platformFee: { gt: 0 },
  masterId: { not: null },
} satisfies Prisma.OrderWhereInput;

export const UNPAID_FEE_WHERE = { ...FEE_WHERE, feePaidAt: null } satisfies Prisma.OrderWhereInput;
