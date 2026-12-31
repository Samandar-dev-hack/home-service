import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export const RESET_TTL_MS = 15 * 60 * 1000;
export const RESET_PATH = '/parolni-tiklash';

export function resetTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function issueResetToken(prisma: PrismaService, userId: number): Promise<string> {
  const token = randomBytes(24).toString('base64url');
  await prisma.$transaction([
    prisma.passwordReset.deleteMany({ where: { userId } }),
    prisma.passwordReset.create({
      data: { tokenHash: resetTokenHash(token), userId, expiresAt: new Date(Date.now() + RESET_TTL_MS) },
    }),
  ]);
  return token;
}
