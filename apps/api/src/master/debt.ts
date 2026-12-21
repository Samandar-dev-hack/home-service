import { Prisma } from '@prisma/client';
import { UNPAID_FEE_WHERE } from '../orders/pricing';

const DEFAULT_DEBT_LIMIT = 300_000;

export type MasterDebt = { amount: number; limit: number; blocked: boolean };

type Db = Pick<Prisma.TransactionClient, 'order'>;

export function debtLimit(): number {
  const raw = process.env.MASTER_DEBT_LIMIT ?? '';
  const limit = /^\d+$/.test(raw) ? Number(raw) : 0;
  return Number.isSafeInteger(limit) && limit > 0 ? limit : DEFAULT_DEBT_LIMIT;
}

export function toDebt(amount: number, limit = debtLimit()): MasterDebt {
  return { amount, limit, blocked: amount >= limit };
}

export async function masterDebt(db: Db, userId: number): Promise<MasterDebt> {
  const { _sum } = await db.order.aggregate({
    where: { ...UNPAID_FEE_WHERE, masterId: userId },
    _sum: { platformFee: true },
  });
  return toDebt(_sum.platformFee ?? 0);
}

export async function masterDebts(db: Db, masterIds: number[]): Promise<Map<number, MasterDebt>> {
  const rows = await db.order.groupBy({
    by: ['masterId'],
    where: { ...UNPAID_FEE_WHERE, masterId: { in: masterIds } },
    _sum: { platformFee: true },
  });
  const amounts = new Map(rows.map((row) => [row.masterId, row._sum.platformFee ?? 0]));
  const limit = debtLimit();
  return new Map(masterIds.map((id) => [id, toDebt(amounts.get(id) ?? 0, limit)]));
}
