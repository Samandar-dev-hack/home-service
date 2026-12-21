import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SessionUser } from '../auth/session-user';
import { orderDir } from '../common/uploads';
import { loadMasterAccess, masterPhotoWhere } from '../master/master-access';
import { PrismaService } from '../prisma/prisma.service';
import { orderError } from './order.errors';
import { PHOTO_EXTENSIONS, detectPhoto } from './photo-body';

const MAX_PHOTOS = 3;

export type StoredPhoto = { mime: string; data: Buffer };

const LATE_PHOTO_MS = 10 * 60 * 1000;

function acceptsPhotos(status: OrderStatus, createdAt: Date): boolean {
  if (status === 'NEW') return true;
  const justTaken = status === 'ASSIGNED' || status === 'ACCEPTED';
  return justTaken && Date.now() - createdAt.getTime() < LATE_PHOTO_MS;
}

@Injectable()
export class OrderPhotosService {
  constructor(private readonly prisma: PrismaService) {}

  async add(customerId: number, orderId: number, body: unknown): Promise<{ id: number }> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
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
        const [locked] = await tx.$queryRaw<{ status: OrderStatus; createdAt: Date }[]>`
          SELECT "status", "createdAt" FROM "Order" WHERE "id" = ${orderId} FOR NO KEY UPDATE`;
        if (!locked || !acceptsPhotos(locked.status, locked.createdAt)) throw orderError('PHOTO_LOCKED');
        if ((await tx.orderPhoto.count({ where: { orderId } })) >= MAX_PHOTOS)
          throw orderError('PHOTO_LIMIT');
        await mkdir(dir, { recursive: true });
        await writeFile(path, body, { flag: 'wx' });
        return tx.orderPhoto.create({
          data: { orderId, fileName, mime, size: body.length },
          select: { id: true },
        });
      });
    } catch (error) {
      await rm(path, { force: true });
      throw error;
    }
  }

  async read(user: SessionUser, orderId: number, photoId: number): Promise<StoredPhoto> {
    const order = await this.viewerWhere(user);
    if (!order) throw new NotFoundException();
    const photo = await this.prisma.orderPhoto.findFirst({ where: { id: photoId, orderId, order } });
    if (!photo) throw new NotFoundException();
    const data = await readFile(join(orderDir(orderId), photo.fileName)).catch(() => null);
    if (!data) throw new NotFoundException();
    return { mime: photo.mime, data };
  }

  private async viewerWhere(user: SessionUser): Promise<Prisma.OrderWhereInput | null> {
    if (user.role === 'CUSTOMER') return { customerId: user.id };
    if (user.role === 'MASTER')
      return masterPhotoWhere(user.id, await loadMasterAccess(this.prisma, user.id));
    return null;
  }
}
