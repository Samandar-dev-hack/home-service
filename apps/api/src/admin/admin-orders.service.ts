import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { isSubscribed } from '../master/subscription';
import { ACTIVE_STATUSES, MAX_ACTIVE, activeCounts, eligibleMasterWhere } from '../master/master-access';
import { masterError } from '../master/master.errors';
import { parseCancelReason } from '../orders/order.dto';
import { orderError } from '../orders/order.errors';
import { PrismaService } from '../prisma/prisma.service';
import { OrderNoticesService } from '../telegram/order-notices.service';
import type { OrderGroup } from './admin.dto';
import {
  ADMIN_DETAIL_INCLUDE,
  ADMIN_SUMMARY_INCLUDE,
  AdminOrderDetail,
  AdminOrderSummary,
  toAdminDetail,
  toAdminSummary,
  waitCutoff,
} from './admin-orders.view';

const LIST_LIMIT = 100;
const FINAL: readonly OrderStatus[] = ['CONFIRMED', 'CANCELLED'];
const GROUP_STATUSES: Record<Exclude<OrderGroup, 'waiting'>, readonly OrderStatus[]> = {
  new: ['NEW'],
  active: ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS', 'DONE_BY_MASTER'],
  done: ['CONFIRMED'],
  cancelled: ['CANCELLED'],
};

export type OrderCounts = Record<OrderGroup | 'all', number>;

export type Candidate = {
  id: number;
  fullName: string;
  phone: string;
  active: number;
  subscriptionBlocked: boolean;
};

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notices: OrderNoticesService,
  ) {}

  async listGroup(group: OrderGroup | null): Promise<AdminOrderSummary[]> {
    if (group === null) return this.list(null, false);
    if (group === 'waiting') return this.list(null, true);
    return this.list(GROUP_STATUSES[group], false);
  }

  async counts(): Promise<OrderCounts> {
    const cutoff = waitCutoff(new Date());
    const [rows, waiting] = await Promise.all([
      this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.order.count({ where: { status: 'NEW', createdAt: { lt: cutoff } } }),
    ]);
    const of = (statuses: readonly OrderStatus[]) =>
      rows.filter((row) => statuses.includes(row.status)).reduce((sum, row) => sum + row._count._all, 0);
    return {
      waiting,
      new: of(GROUP_STATUSES.new),
      active: of(GROUP_STATUSES.active),
      done: of(GROUP_STATUSES.done),
      cancelled: of(GROUP_STATUSES.cancelled),
      all: rows.reduce((sum, row) => sum + row._count._all, 0),
    };
  }

  async list(
    status: OrderStatus | readonly OrderStatus[] | null,
    waitingOnly: boolean,
  ): Promise<AdminOrderSummary[]> {
    const now = new Date();
    const cutoff = waitCutoff(now);
    const statuses = status === null ? null : typeof status === 'string' ? [status] : status;
    const filter: Prisma.OrderWhereInput = statuses ? { status: { in: [...statuses] } } : {};
    const waiting =
      statuses === null || statuses.includes('NEW')
        ? await this.prisma.order.findMany({
            where: { status: 'NEW', createdAt: { lt: cutoff } },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            take: LIST_LIMIT,
            include: ADMIN_SUMMARY_INCLUDE,
          })
        : [];
    const rest =
      waitingOnly || waiting.length >= LIST_LIMIT
        ? []
        : await this.prisma.order.findMany({
            where: { ...filter, NOT: { status: 'NEW', createdAt: { lt: cutoff } } },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: LIST_LIMIT - waiting.length,
            include: ADMIN_SUMMARY_INCLUDE,
          });
    return [...waiting, ...rest].map((order) => toAdminSummary(order, now));
  }

  async detail(id: number): Promise<AdminOrderDetail> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ADMIN_DETAIL_INCLUDE });
    if (!order) throw new NotFoundException();
    return toAdminDetail(order, new Date());
  }

  async candidates(id: number): Promise<Candidate[]> {
    const order = await this.findOrder(id);
    if (order.status !== 'NEW' || order.masterId !== null) return [];
    const profiles = await this.prisma.masterProfile.findMany({
      where: eligibleMasterWhere(order),
      select: { subscribedUntil: true, user: { select: { id: true, fullName: true, phone: true } } },
    });
    const active = await activeCounts(
      this.prisma,
      profiles.map((profile) => profile.user.id),
    );
    const now = new Date();
    return profiles
      .map(({ user, subscribedUntil }) => ({
        ...user,
        active: active.get(user.id) ?? 0,
        subscriptionBlocked: order.warrantyOfId === null && !isSubscribed(subscribedUntil, now),
      }))
      .filter((master) => master.active < MAX_ACTIVE)
      .sort((a, b) => a.active - b.active || a.fullName.localeCompare(b.fullName) || a.id - b.id);
  }

  async assign(adminId: number, id: number, masterId: number): Promise<AdminOrderDetail> {
    const order = await this.findOrder(id);
    await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ subscribedUntil: Date | null }[]>`
        SELECT "subscribedUntil" FROM "MasterProfile" WHERE "userId" = ${masterId} FOR UPDATE`;
      const eligible = await tx.masterProfile.count({
        where: { userId: masterId, ...eligibleMasterWhere(order) },
      });
      if (eligible === 0) throw orderError('MASTER_NOT_ELIGIBLE');
      if (order.warrantyOfId === null && !isSubscribed(locked?.subscribedUntil ?? null))
        throw masterError('MASTER_SUBSCRIPTION_REQUIRED');
      const active = await tx.order.count({ where: { masterId, status: { in: [...ACTIVE_STATUSES] } } });
      if (active >= MAX_ACTIVE) throw masterError('MASTER_BUSY');
      const { count } = await tx.order.updateMany({
        where: { id, status: 'NEW', masterId: null },
        data: { status: 'ACCEPTED', masterId, etaMinutes: null, etaSetAt: null },
      });
      if (count === 0) throw masterError('ORDER_TAKEN');
      await tx.orderEvent.create({ data: { orderId: id, status: 'ACCEPTED', actorId: adminId } });
    });
    this.notices.assigned(id);
    return this.detail(id);
  }

  async cancel(adminId: number, id: number, body: unknown): Promise<AdminOrderDetail> {
    const order = await this.findOrder(id);
    if (FINAL.includes(order.status)) throw orderError('ORDER_CANNOT_CANCEL');
    const cancelReason = parseCancelReason(body);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, status: { notIn: [...FINAL] } },
        data: { status: 'CANCELLED', cancelReason, etaMinutes: null, etaSetAt: null },
      });
      if (count === 0) throw orderError('ORDER_CANNOT_CANCEL');
      await tx.orderEvent.create({
        data: { orderId: id, status: 'CANCELLED', actorId: adminId, note: cancelReason },
      });
    });
    return this.detail(id);
  }

  private async findOrder(id: number) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: { status: true, masterId: true, category: true, districtId: true, warrantyOfId: true },
    });
    if (!order) throw new NotFoundException();
    return order;
  }
}
