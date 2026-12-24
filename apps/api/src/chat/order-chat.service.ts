import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { parseMessage } from '../orders/order.dto';
import { orderError } from '../orders/order.errors';
import { PrismaService } from '../prisma/prisma.service';
import { OrderNoticesService } from '../telegram/order-notices.service';

const OPEN_STATUSES: readonly OrderStatus[] = [
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY',
  'IN_PROGRESS',
  'DONE_BY_MASTER',
];
const SHOWN_MESSAGES = 200;

export type ChatSide = 'customer' | 'master';
export type Participant = { side: ChatSide; userId: number };
export type ChatViewer = Participant | null;

export type ChatMessage = {
  id: number;
  from: ChatSide;
  mine: boolean;
  text: string;
  createdAt: string;
};

export type OrderChat = { messages: ChatMessage[]; open: boolean };

type ChatOrder = { status: OrderStatus; masterId: number | null };

function chatOpen(order: ChatOrder): boolean {
  return order.masterId !== null && OPEN_STATUSES.includes(order.status);
}

function orderWhere(viewer: ChatViewer, orderId: number): Prisma.OrderWhereInput {
  if (viewer === null) return { id: orderId };
  return viewer.side === 'customer'
    ? { id: orderId, customerId: viewer.userId }
    : { id: orderId, masterId: viewer.userId };
}

@Injectable()
export class OrderChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notices: OrderNoticesService,
  ) {}

  async read(viewer: ChatViewer, orderId: number): Promise<OrderChat> {
    const order = await this.prisma.order.findFirst({
      where: orderWhere(viewer, orderId),
      select: { status: true, masterId: true },
    });
    if (!order) throw new NotFoundException();
    const open = chatOpen(order);
    if (viewer !== null && order.masterId === null) return { messages: [], open };
    const rows = await this.prisma.orderMessage.findMany({
      where: { orderId },
      orderBy: { id: 'desc' },
      take: SHOWN_MESSAGES,
      select: { id: true, senderId: true, fromMaster: true, text: true, createdAt: true },
    });
    const messages = rows.reverse().map(
      (row): ChatMessage => ({
        id: row.id,
        from: row.fromMaster ? 'master' : 'customer',
        mine: viewer !== null && row.senderId === viewer.userId,
        text: row.text,
        createdAt: row.createdAt.toISOString(),
      }),
    );
    return { messages, open };
  }

  async send(sender: Participant, orderId: number, body: unknown): Promise<OrderChat> {
    const order = await this.prisma.order.findFirst({
      where: orderWhere(sender, orderId),
      select: { id: true },
    });
    if (!order) throw new NotFoundException();
    const text = parseMessage(body);
    await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<(ChatOrder & { customerId: number })[]>`
        SELECT "status", "masterId", "customerId" FROM "Order" WHERE "id" = ${orderId} FOR NO KEY UPDATE`;
      const ownerId = sender.side === 'customer' ? locked?.customerId : locked?.masterId;
      if (!locked || ownerId !== sender.userId) throw new NotFoundException();
      if (!chatOpen(locked)) throw orderError('CHAT_CLOSED');
      await tx.orderMessage.create({
        data: { orderId, senderId: sender.userId, fromMaster: sender.side === 'master', text },
      });
    });
    this.notices.message(orderId, sender.side, text);
    return this.read(sender, orderId);
  }
}
