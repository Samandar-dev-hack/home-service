import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { ListedRole } from './admin.dto';

const LIST_LIMIT = 50;
const PASSWORD_LENGTH = 10;
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const MANAGED_ROLES: Role[] = ['CUSTOMER', 'MASTER'];

export type AdminUser = { id: number; fullName: string; phone: string; role: Role; createdAt: string };
export type UserCounts = { all: number; CUSTOMER: number; MASTER: number };

export function generatePassword(): string {
  return Array.from(
    { length: PASSWORD_LENGTH },
    () => PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)],
  ).join('');
}

export function searchWhere(query: string): Prisma.UserWhereInput {
  if (query === '') return {};
  const digits = query.replace(/\D/g, '');
  const name: Prisma.UserWhereInput = { fullName: { contains: query, mode: 'insensitive' } };
  return { OR: digits === '' ? [name] : [{ phone: { contains: digits } }, name] };
}

@Injectable()
export class AdminUsersService {
  private readonly cost = Number.parseInt(process.env.BCRYPT_COST ?? '12', 10);

  constructor(private readonly prisma: PrismaService) {}

  async counts(query: string): Promise<UserCounts> {
    const rows = await this.prisma.user.groupBy({
      by: ['role'],
      where: { role: { in: MANAGED_ROLES }, deletedAt: null, ...searchWhere(query) },
      _count: { _all: true },
    });
    const of = (role: Role) => rows.find((row) => row.role === role)?._count._all ?? 0;
    return { all: of('CUSTOMER') + of('MASTER'), CUSTOMER: of('CUSTOMER'), MASTER: of('MASTER') };
  }

  async list(query: string, role: ListedRole | null = null): Promise<AdminUser[]> {
    const users = await this.prisma.user.findMany({
      where: { role: role ? role : { in: MANAGED_ROLES }, deletedAt: null, ...searchWhere(query) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LIST_LIMIT,
      select: { id: true, fullName: true, phone: true, role: true, createdAt: true },
    });
    return users.map((user) => ({ ...user, createdAt: user.createdAt.toISOString() }));
  }

  async resetPassword(id: number): Promise<string> {
    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, this.cost);
    const { count } = await this.prisma.user.updateMany({
      where: { id, role: { in: MANAGED_ROLES }, deletedAt: null },
      data: { passwordHash, mustChangePassword: true, sessionVersion: { increment: 1 } },
    });
    if (count === 0) throw new NotFoundException();
    return password;
  }
}
