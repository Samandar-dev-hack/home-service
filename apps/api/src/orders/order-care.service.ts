import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Order, Prisma } from '@prisma/client';
import { ACTIVE_STATUSES, MAX_ACTIVE, eligibleMasterWhere } from '../master/master-access';
import { PrismaService } from '../prisma/prisma.service';
import { parseComplaint, parseReview, parseWarranty } from './order.dto';
import { orderError } from './order.errors';
import { FINAL_STATUSES, LOW_RATING_MAX, complaintAllowed, reviewOpen, warrantyUntil } from './order.rules';
import { OrderDetail } from './order.view';
import { OrdersService } from './orders.service';

const WARRANTY_NOTE = 'warranty';

type Tx = Prisma.TransactionClient;

@Injectable()
export class OrderCareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
  ) {}

  async review(customerId: number, id: number, body: unknown): Promise<OrderDetail> {
    const order = await this.prisma.order.findFirst({
      where: { id, customerId },
      select: { status: true, confirmedAt: true, masterId: true, review: { select: { id: true } } },
    });
    if (!order) throw new NotFoundException();
    const input = parseReview(body);
    if (!reviewOpen(order, new Date())) throw orderError('REVIEW_NOT_ALLOWED');
    if (order.review) throw orderError('REVIEW_EXISTS');
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.review.create({
          data: { orderId: id, masterId: order.masterId, stars: input.stars, comment: input.comment },
        });
        if (input.stars <= LOW_RATING_MAX) {
          await tx.complaint.create({ data: { orderId: id, kind: 'LOW_RATING' } });
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw orderError('REVIEW_EXISTS');
      }
      throw error;
    }
    return this.orders.detail(customerId, id);
  }

  async complain(customerId: number, id: number, body: unknown): Promise<OrderDetail> {
    const order = await this.prisma.order.findFirst({
      where: { id, customerId },
      select: { status: true, masterId: true, createdAt: true },
    });
    if (!order) throw new NotFoundException();
    const text = parseComplaint(body);
    if (!complaintAllowed(order, new Date())) throw orderError('COMPLAINT_NOT_ALLOWED');
    await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const open = await tx.complaint.count({ where: { orderId: id, kind: 'TEXT', resolvedAt: null } });
      if (open > 0) throw orderError('COMPLAINT_EXISTS');
      await tx.complaint.create({ data: { orderId: id, kind: 'TEXT', text } });
    });
    return this.orders.detail(customerId, id);
  }

  async callWarranty(customerId: number, id: number, body: unknown): Promise<OrderDetail> {
    const original = await this.prisma.order.findFirst({ where: { id, customerId } });
    if (!original) throw new NotFoundException();
    const text = parseWarranty(body);
    const until = warrantyUntil(original);
    if (until === null || new Date() >= until) throw orderError('WARRANTY_NOT_ALLOWED');
    const createdId = await this.prisma.$transaction(async (tx) => {
      await this.lockOrder(tx, id);
      const open = await tx.order.count({
        where: { warrantyOfId: id, status: { notIn: [...FINAL_STATUSES] } },
      });
      if (open > 0) throw orderError('WARRANTY_EXISTS');
      const masterId =
        original.masterId !== null && (await this.masterFree(tx, original.masterId, original))
          ? original.masterId
          : null;
      const created = await tx.order.create({
        data: {
          customerId,
          masterId,
          serviceKey: original.serviceKey,
          category: original.category,
          description: text,
          urgent: false,
          timeSlot: 'ASAP',
          priceKind: 'FIXED',
          baseAmount: 0,
          surcharge: 0,
          total: 0,
          districtId: original.districtId,
          addressText: original.addressText,
          contactPhone: original.contactPhone,
          latitude: original.latitude,
          longitude: original.longitude,
          status: masterId === null ? 'NEW' : 'ASSIGNED',
          warrantyOfId: id,
          clientKey: `warranty-${randomUUID()}`,
          events: { create: { status: 'NEW', actorId: customerId } },
        },
        select: { id: true },
      });
      if (masterId !== null) {
        await tx.orderEvent.create({
          data: { orderId: created.id, status: 'ASSIGNED', actorId: null, note: WARRANTY_NOTE },
        });
      }
      return created.id;
    });
    return this.orders.detail(customerId, createdId);
  }

  private async lockOrder(tx: Tx, id: number): Promise<void> {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;
  }

  private async masterFree(
    tx: Tx,
    masterId: number,
    order: Pick<Order, 'category' | 'districtId'>,
  ): Promise<boolean> {
    await tx.$queryRaw`SELECT "id" FROM "MasterProfile" WHERE "userId" = ${masterId} FOR UPDATE`;
    const eligible = await tx.masterProfile.count({
      where: { userId: masterId, ...eligibleMasterWhere(order) },
    });
    if (eligible === 0) return false;
    const active = await tx.order.count({ where: { masterId, status: { in: [...ACTIVE_STATUSES] } } });
    return active < MAX_ACTIVE;
  }
}
