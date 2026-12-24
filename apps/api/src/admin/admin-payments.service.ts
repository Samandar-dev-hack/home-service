import { Injectable } from '@nestjs/common';
import { PERSON_SELECT, Person, toPerson } from '../common/person';
import { PrismaService } from '../prisma/prisma.service';

const LIST_LIMIT = 200;
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

export type SubscriptionPaymentRow = {
  id: number;
  master: Person;
  amount: number;
  startsAt: string;
  endsAt: string;
  createdAt: string;
};

export type SubscriptionPayments = { payments: SubscriptionPaymentRow[]; monthTotal: number };

export function tashkentMonthStart(now: Date): Date {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - TASHKENT_OFFSET_MS);
}

@Injectable()
export class AdminPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(now = new Date()): Promise<SubscriptionPayments> {
    const [rows, month] = await Promise.all([
      this.prisma.subscriptionPayment.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: LIST_LIMIT,
        select: {
          id: true,
          amount: true,
          startsAt: true,
          endsAt: true,
          createdAt: true,
          master: { select: PERSON_SELECT },
        },
      }),
      this.prisma.subscriptionPayment.aggregate({
        where: { createdAt: { gte: tashkentMonthStart(now) } },
        _sum: { amount: true },
      }),
    ]);
    return {
      payments: rows.map((row) => ({
        id: row.id,
        master: toPerson(row.master),
        amount: row.amount,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        createdAt: row.createdAt.toISOString(),
      })),
      monthTotal: month._sum.amount ?? 0,
    };
  }
}
