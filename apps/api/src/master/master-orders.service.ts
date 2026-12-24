import { Injectable, NotFoundException } from '@nestjs/common';
import { MasterStatus, OrderStatus, Prisma, PriceKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrderNoticesService } from '../telegram/order-notices.service';
import { isSubscribed } from './subscription';
import { distanceKm } from './distance';
import {
  ACTIVE_STATUSES,
  MAX_ACTIVE,
  MasterAccess,
  RELEASED,
  availableWhere,
  loadMasterAccess,
} from './master-access';
import { priceOrder } from '../orders/pricing';
import { Location, parseFinish, parseReleaseReason } from './master.dto';
import { masterError } from './master.errors';
import {
  AVAILABLE_INCLUDE,
  AvailableOrder,
  MASTER_ORDER_INCLUDE,
  MasterOrder,
  MasterOrderSummary,
  isActive,
  toAvailable,
  toMasterOrder,
  toMasterSummary,
} from './master.view';

type Transition = {
  from: OrderStatus;
  data: Prisma.OrderUncheckedUpdateManyInput & { status: OrderStatus };
  note: string | null;
};

function compareAvailable(a: AvailableOrder, b: AvailableOrder): number {
  if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
  if (a.distanceKm !== b.distanceKm) {
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  }
  return a.createdAt.localeCompare(b.createdAt) || a.id - b.id;
}

function compareOwn(a: MasterOrderSummary, b: MasterOrderSummary): number {
  const active = Number(isActive(b.status)) - Number(isActive(a.status));
  return active || b.createdAt.localeCompare(a.createdAt) || b.id - a.id;
}

@Injectable()
export class MasterOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notices: OrderNoticesService,
  ) {}

  async available(userId: number, location: Location): Promise<AvailableOrder[]> {
    const access = await this.approvedAccess(userId);
    if (!isSubscribed(access.subscribedUntil)) return [];
    const orders = await this.prisma.order.findMany({
      where: availableWhere(access),
      include: AVAILABLE_INCLUDE,
    });
    return orders
      .map((order) => {
        const distance =
          location && order.latitude !== null && order.longitude !== null
            ? distanceKm(location.latitude, location.longitude, order.latitude, order.longitude)
            : null;
        return toAvailable(order, distance);
      })
      .sort(compareAvailable);
  }

  async take(userId: number, orderId: number): Promise<MasterOrder> {
    const access = await this.approvedAccess(userId);
    const visible = await this.prisma.order.findFirst({
      where: { id: orderId, category: { in: access.categories }, districtId: { in: access.districtIds } },
      select: { id: true },
    });
    if (!visible) throw new NotFoundException();
    const taken = await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ status: MasterStatus; subscribedUntil: Date | null }[]>`
        SELECT "status", "subscribedUntil" FROM "MasterProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      if (locked?.status !== 'APPROVED') throw masterError('MASTER_NOT_APPROVED');
      const current = await tx.order.findUnique({
        where: { id: orderId },
        select: { masterId: true, status: true },
      });
      if (current?.masterId === userId && current.status === 'ACCEPTED') return false;
      if (!isSubscribed(locked.subscribedUntil)) throw masterError('SUBSCRIPTION_REQUIRED');
      const active = await tx.order.count({
        where: { masterId: userId, status: { in: [...ACTIVE_STATUSES] } },
      });
      if (active >= MAX_ACTIVE) throw masterError('MASTER_BUSY');
      const { count } = await tx.order.updateMany({
        where: { id: orderId, status: 'NEW', masterId: null },
        data: { status: 'ACCEPTED', masterId: userId, etaMinutes: null, etaSetAt: null },
      });
      if (count === 0) throw masterError('ORDER_TAKEN');
      await tx.orderEvent.create({ data: { orderId, status: 'ACCEPTED', actorId: userId } });
      return true;
    });
    if (taken) this.notices.taken(orderId);
    return this.detail(userId, orderId);
  }

  async list(userId: number): Promise<MasterOrderSummary[]> {
    const orders = await this.prisma.order.findMany({ where: { masterId: userId } });
    return orders.map(toMasterSummary).sort(compareOwn);
  }

  async detail(userId: number, orderId: number): Promise<MasterOrder> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, masterId: userId },
      include: MASTER_ORDER_INCLUDE,
    });
    if (!order) throw new NotFoundException();
    return toMasterOrder(order);
  }

  async finish(userId: number, orderId: number, body: unknown): Promise<MasterOrder> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, masterId: userId },
      select: { warrantyOfId: true },
    });
    if (!order) throw new NotFoundException();
    const { note, materialsAmount, amount } = parseFinish(body);
    const warranty = order.warrantyOfId !== null;
    if (!warranty && amount === null) throw masterError('QUOTE_INVALID');
    const price =
      warranty || amount === null
        ? {}
        : {
            ...priceOrder('FIXED', amount),
            quoteAmount: amount,
            quoteNote: note ?? '',
            quoteStatus: 'APPROVED' as const,
            quoteSentAt: new Date(),
          };
    await this.transition(userId, orderId, {
      from: 'ACCEPTED',
      data: { status: 'DONE_BY_MASTER', doneAt: new Date(), masterNote: note, materialsAmount, ...price },
      note: null,
    });
    this.notices.finished(orderId);
    return this.detail(userId, orderId);
  }

  async release(userId: number, orderId: number, body: unknown): Promise<void> {
    await this.assertOwn(userId, orderId);
    const reason = parseReleaseReason(body);
    await this.transition(userId, orderId, {
      from: 'ACCEPTED',
      data: RELEASED,
      note: reason,
    });
  }

  private async approvedAccess(userId: number): Promise<MasterAccess> {
    const access = await loadMasterAccess(this.prisma, userId);
    if (access?.status !== 'APPROVED') throw masterError('MASTER_NOT_APPROVED');
    return access;
  }

  private async assertOwn(userId: number, orderId: number): Promise<void> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, masterId: userId },
      select: { id: true },
    });
    if (!order) throw new NotFoundException();
  }

  private async transition(userId: number, orderId: number, step: Transition): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: orderId, masterId: userId, status: step.from },
        data: step.data,
      });
      if (count === 0) throw masterError('ORDER_WRONG_STATUS');
      await tx.orderEvent.create({
        data: { orderId, status: step.data.status, actorId: userId, note: step.note },
      });
    });
  }
}
