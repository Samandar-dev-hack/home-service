import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type EarningOrder = {
  id: number;
  serviceKey: string;
  confirmedAt: string | null;
  workAmount: number;
  materialsAmount: number | null;
};

export type Earnings = { orders: EarningOrder[]; totals: { work: number } };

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
      },
    });
    const orders = rows.map(
      (row): EarningOrder => ({
        id: row.id,
        serviceKey: row.serviceKey,
        confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
        workAmount: row.baseAmount + row.surcharge,
        materialsAmount: row.materialsAmount,
      }),
    );
    return { orders, totals: { work: orders.reduce((total, order) => total + order.workAmount, 0) } };
  }
}
