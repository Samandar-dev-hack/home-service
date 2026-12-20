import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { uploadDir } from '../common/uploads';
import { orderError } from '../orders/order.errors';
import { PHOTO_EXTENSIONS, detectPhoto } from '../orders/photo-body';
import { PrismaService } from '../prisma/prisma.service';
import { masterError } from './master.errors';

const MAX_WORK_PHOTOS = 4;

function orderDir(orderId: number): string {
  return uploadDir('orders', String(orderId));
}

export type StoredWorkPhoto = { mime: string; data: Buffer };

@Injectable()
export class WorkPhotosService {
  constructor(private readonly prisma: PrismaService) {}

  async add(masterId: number, orderId: number, body: unknown): Promise<{ id: number }> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, masterId },
      select: { id: true },
    });
    if (!order) throw new NotFoundException();
    const mime = detectPhoto(body);
    if (!mime || !Buffer.isBuffer(body)) throw orderError('PHOTO_INVALID');
    const dir = orderDir(orderId);
    const fileName = `${randomUUID()}${PHOTO_EXTENSIONS[mime]}`;
    const path = join(dir, fileName);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const [locked] = await tx.$queryRaw<{ status: OrderStatus; masterId: number | null }[]>`
          SELECT "status", "masterId" FROM "Order" WHERE "id" = ${orderId} FOR NO KEY UPDATE`;
        if (locked?.masterId !== masterId || locked.status !== 'IN_PROGRESS') {
          throw masterError('ORDER_WRONG_STATUS');
        }
        if ((await tx.orderWorkPhoto.count({ where: { orderId } })) >= MAX_WORK_PHOTOS) {
          throw masterError('WORK_PHOTO_LIMIT');
        }
        await mkdir(dir, { recursive: true });
        await writeFile(path, body, { flag: 'wx' });
        return tx.orderWorkPhoto.create({
          data: { orderId, fileName, mime, size: body.length },
          select: { id: true },
        });
      });
    } catch (error) {
      await rm(path, { force: true });
      throw error;
    }
  }

  async read(order: Prisma.OrderWhereInput, orderId: number, photoId: number): Promise<StoredWorkPhoto> {
    const photo = await this.prisma.orderWorkPhoto.findFirst({
      where: { id: photoId, orderId, order: { ...order, id: orderId } },
    });
    if (!photo) throw new NotFoundException();
    const data = await readFile(join(orderDir(orderId), photo.fileName)).catch(() => null);
    if (!data) throw new NotFoundException();
    return { mime: photo.mime, data };
  }
}
