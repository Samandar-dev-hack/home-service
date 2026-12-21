import { Injectable, NotFoundException } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { uploadDir } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';

export function masterDir(profileId: number): string {
  return uploadDir('masters', String(profileId));
}

export type StoredDocument = { mime: string; data: Buffer };

@Injectable()
export class MasterDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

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
