import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type EarningOrder = {
  id: number;
  serviceKey: string;
  confirmedAt: string | null;
  workAmount: number;
  materialsAmount: number | null;
  platformFee: number;
  net: number;
  feePaid: boolean;
};

export type Earnings = {
  orders: EarningOrder[];
  totals: { work: number; fees: number; net: number; unpaidFees: number };
};

@Injectable()
export class MasterEarningsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: number): Promise<Earnings> {
    const rows = await this.prisma.order.findMany({
      where: { masterId: userId, status: 'CONFIRMED' },
      orderBy: [{ confirmedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        serviceKey: true,
        confirmedAt: true,
        baseAmount: true,
        surcharge: true,
        materialsAmount: true,
        platformFee: true,
        feePaidAt: true,
      },
    });
    const orders = rows.map((row): EarningOrder => {
      const workAmount = row.baseAmount + row.surcharge;
      const platformFee = row.platformFee ?? 0;
      return {
        id: row.id,
        serviceKey: row.serviceKey,
        confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
        workAmount,
        materialsAmount: row.materialsAmount,
        platformFee,
        net: workAmount - platformFee,
        feePaid: row.feePaidAt !== null,
      };
    });
    const sum = (pick: (order: EarningOrder) => number) =>
      orders.reduce((total, order) => total + pick(order), 0);
    return {
      orders,
      totals: {
        work: sum((order) => order.workAmount),
        fees: sum((order) => order.platformFee),
        net: sum((order) => order.net),
        unpaidFees: sum((order) => (order.feePaid ? 0 : order.platformFee)),
      },
    };
  }
}
