import { Injectable } from '@nestjs/common';
import { eligibleMasterWhere } from '../master/master-access';
import { subscriptionEnabled } from '../master/subscription';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from './telegram.service';
import { NOTICES } from './telegram.texts';

const NOTICE_SELECT = {
  id: true,
  serviceKey: true,
  category: true,
  urgent: true,
  districtId: true,
  customerId: true,
  masterId: true,
  status: true,
  district: { select: { slug: true } },
  master: { select: { fullName: true } },
} as const;

export type ChatSender = 'customer' | 'master';

@Injectable()
export class OrderNoticesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  placed(orderId: number): void {
    this.telegram.background(async () => {
      const order = await this.order(orderId);
      if (!order || order.status !== 'NEW' || order.masterId !== null) return;
      const masters = await this.prisma.masterProfile.findMany({
        where: {
          ...eligibleMasterWhere(order),
          ...(subscriptionEnabled() ? { subscribedUntil: { gt: new Date() } } : {}),
          user: { role: 'MASTER', deletedAt: null, telegramChatId: { not: null } },
        },
        select: { userId: true },
      });
      const text = NOTICES.available(order);
      await Promise.all(masters.map((master) => this.telegram.notify(master.userId, text)));
    });
  }

  taken(orderId: number): void {
    this.telegram.background(async () => {
      const order = await this.order(orderId);
      if (!order?.master) return;
      await this.telegram.notify(order.customerId, NOTICES.taken(order, order.master.fullName));
    });
  }

  finished(orderId: number): void {
    this.telegram.background(async () => {
      const order = await this.order(orderId);
      if (!order) return;
      await this.telegram.notify(order.customerId, NOTICES.finished(order));
    });
  }

  assigned(orderId: number): void {
    this.telegram.background(async () => {
      const order = await this.order(orderId);
      if (order?.masterId == null) return;
      await this.telegram.notify(order.masterId, NOTICES.assigned(order));
    });
  }

  cancelled(orderId: number): void {
    this.telegram.background(async () => {
      const order = await this.order(orderId);
      if (order?.masterId == null || order.status !== 'CANCELLED') return;
      await this.telegram.notify(order.masterId, NOTICES.cancelled(order));
    });
  }

  message(orderId: number, from: ChatSender, text: string): void {
    this.telegram.background(async () => {
      const order = await this.order(orderId);
      if (!order) return;
      if (from === 'customer') {
        if (order.masterId !== null)
          await this.telegram.notify(order.masterId, NOTICES.fromCustomer(order, text));
        return;
      }
      await this.telegram.notify(order.customerId, NOTICES.fromMaster(order, text));
    });
  }

  private order(orderId: number) {
    return this.prisma.order.findUnique({ where: { id: orderId }, select: NOTICE_SELECT });
  }
}
