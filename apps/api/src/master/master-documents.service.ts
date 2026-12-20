import { Injectable, NotFoundException } from '@nestjs/common';
import { MasterStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { authError } from '../auth/auth.errors';
import { uploadDir } from '../common/uploads';
import { orderError } from '../orders/order.errors';
import { PHOTO_EXTENSIONS, detectPhoto } from '../orders/photo-body';
import { PrismaService } from '../prisma/prisma.service';
import { masterError } from './master.errors';

const MAX_DOCUMENTS = 3;

export function masterDir(profileId: number): string {
  return uploadDir('masters', String(profileId));
}

export type StoredDocument = { mime: string; data: Buffer };

@Injectable()
export class MasterDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  async add(userId: number, body: unknown): Promise<{ id: number }> {
    const profile = await this.prisma.masterProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new NotFoundException();
    const mime = detectPhoto(body);
    if (!mime || !Buffer.isBuffer(body)) throw orderError('PHOTO_INVALID');
    const dir = masterDir(profile.id);
    const fileName = `${randomUUID()}${PHOTO_EXTENSIONS[mime]}`;
    const path = join(dir, fileName);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "MasterProfile" WHERE "id" = ${profile.id} FOR UPDATE`;
        const count = await tx.masterDocument.count({ where: { masterProfileId: profile.id } });
        if (count >= MAX_DOCUMENTS) throw masterError('DOCUMENT_LIMIT');
        await mkdir(dir, { recursive: true });
        await writeFile(path, body, { flag: 'wx' });
        return tx.masterDocument.create({
          data: { masterProfileId: profile.id, fileName, mime, size: body.length },
          select: { id: true },
        });
      });
    } catch (error) {
      await rm(path, { force: true });
      throw error;
    }
  }

  async remove(userId: number, documentId: number): Promise<void> {
    const removed = await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: number; status: MasterStatus }[]>`
        SELECT "id", "status" FROM "MasterProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      if (!locked) throw new NotFoundException();
      const document = await tx.masterDocument.findFirst({
        where: { id: documentId, masterProfileId: locked.id },
      });
      if (!document) throw new NotFoundException();
      if (locked.status === 'APPROVED') throw authError('FORBIDDEN');
      await tx.masterDocument.delete({ where: { id: document.id } });
      return { profileId: locked.id, fileName: document.fileName };
    });
    await rm(join(masterDir(removed.profileId), removed.fileName), { force: true });
  }

  async read(masterUserId: number, documentId: number): Promise<StoredDocument> {
    const document = await this.prisma.masterDocument.findFirst({
      where: { id: documentId, masterProfile: { userId: masterUserId, user: { role: 'MASTER' } } },
    });
    if (!document) throw new NotFoundException();
    const data = await readFile(join(masterDir(document.masterProfileId), document.fileName)).catch(
      () => null,
    );
    if (!data) throw new NotFoundException();
    return { mime: document.mime, data };
  }
}
