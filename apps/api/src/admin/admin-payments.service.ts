import { Injectable, NotFoundException } from '@nestjs/common';
import { httpError } from '../common/http-errors';
import { debtLimit, toDebt } from '../master/debt';
import { orderError } from '../orders/order.errors';
import { FEE_WHERE, UNPAID_FEE_WHERE } from '../orders/pricing';
import { PrismaService } from '../prisma/prisma.service';
import { PERSON_SELECT, Person, toPerson } from '../common/person';

export type PaymentOrder = {
  id: number;
  serviceKey: string;
  confirmedAt: string | null;
  workAmount: number;
  platformFee: number;
  feePaidAt: string | null;
};

export type MasterPayments = {
  master: Person;
  unpaidTotal: number;
  limit: number;
  blocked: boolean;
  orders: PaymentOrder[];
};

type MasterFees = Pick<MasterPayments, 'master' | 'unpaidTotal' | 'orders'>;

export type FeeMark = { id: number; platformFee: number; feePaidAt: string | null };

export { FEE_WHERE, UNPAID_FEE_WHERE };

export function parseUnpaid(value: unknown): boolean {
  if (value === undefined) return false;
  if (value === '1') return true;
  throw httpError('BAD_REQUEST');
}

@Injectable()
export class AdminPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(unpaidOnly: boolean): Promise<MasterPayments[]> {
    const rows = await this.prisma.order.findMany({
      where: unpaidOnly ? UNPAID_FEE_WHERE : FEE_WHERE,
      orderBy: [{ confirmedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        serviceKey: true,
        confirmedAt: true,
        baseAmount: true,
        surcharge: true,
        platformFee: true,
        feePaidAt: true,
        master: { select: PERSON_SELECT },
      },
    });
    const byMaster = new Map<number, MasterFees>();
    for (const row of rows) {
      if (!row.master) continue;
      const entry = byMaster.get(row.master.id) ?? {
        master: toPerson(row.master),
        unpaidTotal: 0,
        orders: [],
      };
      const platformFee = row.platformFee ?? 0;
      entry.orders.push({
        id: row.id,
        serviceKey: row.serviceKey,
        confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
        workAmount: row.baseAmount + row.surcharge,
        platformFee,
        feePaidAt: row.feePaidAt ? row.feePaidAt.toISOString() : null,
      });
      if (!row.feePaidAt) entry.unpaidTotal += platformFee;
      byMaster.set(row.master.id, entry);
    }
    const limit = debtLimit();
    return [...byMaster.values()]
      .sort((a, b) => b.unpaidTotal - a.unpaidTotal || a.master.fullName.localeCompare(b.master.fullName))
      .map(({ master, unpaidTotal, orders }) => {
        const { blocked } = toDebt(unpaidTotal, limit);
        return { master, unpaidTotal, limit, blocked, orders };
      });
  }

  async markPaid(id: number): Promise<FeeMark> {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: { status: true, platformFee: true },
    });
    if (!order) throw new NotFoundException();
    if (order.status !== 'CONFIRMED' || !order.platformFee) throw orderError('FEE_NOT_APPLICABLE');
    await this.prisma.order.updateMany({ where: { id, feePaidAt: null }, data: { feePaidAt: new Date() } });
    const marked = await this.prisma.order.findUniqueOrThrow({
      where: { id },
      select: { id: true, platformFee: true, feePaidAt: true },
    });
    return {
      id: marked.id,
      platformFee: marked.platformFee ?? 0,
      feePaidAt: marked.feePaidAt ? marked.feePaidAt.toISOString() : null,
    };
  }
}
