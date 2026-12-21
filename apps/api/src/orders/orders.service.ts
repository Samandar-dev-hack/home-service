import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AddressInput, addressText } from '../addresses/address.dto';
import { AddressesService } from '../addresses/addresses.service';
import { masterError } from '../master/master.errors';
import { PrismaService } from '../prisma/prisma.service';
import { OrderInput, PlaceInput, parseCancelReason, parsePaidAmount } from './order.dto';
import { orderError } from './order.errors';
import {
  CANCELLABLE,
  ORDER_DETAIL_INCLUDE,
  OrderDetail,
  OrderSummary,
  toDetail,
  toSummary,
} from './order.view';
import { platformFee, priceOrder } from './pricing';

const QUOTE_DECLINED = 'Smeta rad etildi';

type ResolvedPlace = {
  districtId: number;
  addressText: string;
  latitude: number | null;
  longitude: number | null;
  saveAddress: AddressInput | null;
};

export type PlacedOrder = { created: boolean; order: OrderDetail };

type SeenQuote = { urgent: boolean; quoteAmount: number; quoteSentAt: Date | null };

function pendingWhere(customerId: number, id: number, seen: SeenQuote): Prisma.OrderWhereInput {
  return {
    id,
    customerId,
    status: 'ON_THE_WAY',
    quoteStatus: 'SENT',
    quoteAmount: seen.quoteAmount,
    quoteSentAt: seen.quoteSentAt,
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly addresses: AddressesService,
  ) {}

  async create(customerId: number, input: OrderInput): Promise<PlacedOrder> {
    const existing = await this.findByClientKey(customerId, input.clientKey);
    if (existing) return { created: false, order: existing };
    const service = await this.prisma.service.findFirst({ where: { key: input.serviceKey, active: true } });
    if (!service) throw orderError('SERVICE_INVALID');
    const place = await this.resolvePlace(customerId, input.place);
    const contactPhone = input.phone ?? (await this.accountPhone(customerId));
    const price = priceOrder(service.priceKind, service.amount, input.urgent);
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        if (place.saveAddress) await this.addresses.saveIfRoom(tx, customerId, place.saveAddress);
        const order = await tx.order.create({
          data: {
            customerId,
            serviceKey: service.key,
            category: service.category,
            description: input.description,
            urgent: input.urgent,
            timeSlot: input.timeSlot,
            visitStart: input.visitStart,
            priceKind: service.priceKind,
            ...price,
            districtId: place.districtId,
            addressText: place.addressText,
            contactPhone,
            latitude: place.latitude,
            longitude: place.longitude,
            clientKey: input.clientKey,
            events: { create: { status: 'NEW', actorId: customerId } },
          },
          select: { id: true },
        });
        return order.id;
      });
      return { created: true, order: await this.detail(customerId, id) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const again = await this.findByClientKey(customerId, input.clientKey);
        if (again) return { created: false, order: again };
      }
      throw error;
    }
  }

  async list(customerId: number): Promise<OrderSummary[]> {
    const orders = await this.prisma.order.findMany({
      where: { customerId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return orders.map(toSummary);
  }

  async detail(customerId: number, id: number): Promise<OrderDetail> {
    const order = await this.prisma.order.findFirst({
      where: { id, customerId },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) throw new NotFoundException();
    return toDetail(order);
  }

  async cancel(customerId: number, id: number, body: unknown): Promise<OrderDetail> {
    const order = await this.prisma.order.findFirst({ where: { id, customerId }, select: { status: true } });
    if (!order) throw new NotFoundException();
    if (!CANCELLABLE.includes(order.status)) throw orderError('ORDER_CANNOT_CANCEL');
    const cancelReason = parseCancelReason(body);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, customerId, status: { in: [...CANCELLABLE] } },
        data: { status: 'CANCELLED', cancelReason },
      });
      if (count === 0) throw orderError('ORDER_CANNOT_CANCEL');
      await tx.orderEvent.create({
        data: { orderId: id, status: 'CANCELLED', actorId: customerId, note: cancelReason },
      });
    });
    return this.detail(customerId, id);
  }

  async confirm(customerId: number, id: number, body: unknown): Promise<OrderDetail> {
    const order = await this.prisma.order.findFirst({
      where: { id, customerId },
      select: { baseAmount: true, surcharge: true, warrantyOfId: true },
    });
    if (!order) throw new NotFoundException();
    const paidAmount = parsePaidAmount(body);
    const fee = order.warrantyOfId === null ? platformFee(order.baseAmount + order.surcharge) : 0;
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, customerId, status: 'DONE_BY_MASTER' },
        data: { status: 'CONFIRMED', confirmedAt: new Date(), platformFee: fee, paidAmount },
      });
      if (count === 0) throw masterError('ORDER_WRONG_STATUS');
      await tx.orderEvent.create({ data: { orderId: id, status: 'CONFIRMED', actorId: customerId } });
    });
    return this.detail(customerId, id);
  }

  async approveQuote(customerId: number, id: number): Promise<OrderDetail> {
    const seen = await this.pendingQuote(customerId, id);
    const price = priceOrder('FIXED', seen.quoteAmount, seen.urgent);
    const { count } = await this.prisma.order.updateMany({
      where: pendingWhere(customerId, id, seen),
      data: { ...price, quoteStatus: 'APPROVED' },
    });
    if (count === 0) throw orderError('QUOTE_NOT_PENDING');
    return this.detail(customerId, id);
  }

  async declineQuote(customerId: number, id: number): Promise<OrderDetail> {
    const seen = await this.pendingQuote(customerId, id);
    const price = priceOrder('ON_SITE', null, seen.urgent);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: pendingWhere(customerId, id, seen),
        data: { ...price, quoteStatus: 'DECLINED', status: 'CANCELLED', cancelReason: QUOTE_DECLINED },
      });
      if (count === 0) throw orderError('QUOTE_NOT_PENDING');
      await tx.orderEvent.create({
        data: { orderId: id, status: 'CANCELLED', actorId: customerId, note: QUOTE_DECLINED },
      });
    });
    return this.detail(customerId, id);
  }

  private async pendingQuote(customerId: number, id: number): Promise<SeenQuote> {
    const order = await this.prisma.order.findFirst({
      where: { id, customerId },
      select: { status: true, urgent: true, quoteStatus: true, quoteAmount: true, quoteSentAt: true },
    });
    if (!order) throw new NotFoundException();
    if (order.status !== 'ON_THE_WAY' || order.quoteStatus !== 'SENT' || order.quoteAmount === null) {
      throw orderError('QUOTE_NOT_PENDING');
    }
    return { urgent: order.urgent, quoteAmount: order.quoteAmount, quoteSentAt: order.quoteSentAt };
  }

  private async accountPhone(customerId: number): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: customerId },
      select: { phone: true },
    });
    return user.phone;
  }

  private async findByClientKey(customerId: number, clientKey: string): Promise<OrderDetail | null> {
    const order = await this.prisma.order.findUnique({
      where: { customerId_clientKey: { customerId, clientKey } },
      include: ORDER_DETAIL_INCLUDE,
    });
    return order ? toDetail(order) : null;
  }

  private async resolvePlace(customerId: number, place: PlaceInput): Promise<ResolvedPlace> {
    if (place.kind === 'saved') {
      const saved = await this.prisma.address.findFirst({
        where: { id: place.addressId, userId: customerId },
      });
      if (!saved) throw orderError('ADDRESS_INVALID');
      return {
        districtId: saved.districtId,
        addressText: addressText(saved),
        latitude: saved.latitude,
        longitude: saved.longitude,
        saveAddress: null,
      };
    }
    await this.addresses.assertDistrict(place.address.districtId);
    return {
      districtId: place.address.districtId,
      addressText: addressText(place.address),
      latitude: place.address.latitude,
      longitude: place.address.longitude,
      saveAddress: place.save ? place.address : null,
    };
  }
}
