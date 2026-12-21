import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OrderStatus, Prisma, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { UNPAID_FEE_WHERE } from '../admin/admin-payments.service';
import { masterDir } from '../master/master-documents.service';
import { FINAL_STATUSES } from '../orders/order.rules';
import { PrismaService } from '../prisma/prisma.service';
import {
  ChangePasswordInput,
  DeleteAccountInput,
  LoginInput,
  MAX_PASSWORD_BYTES,
  RegisterInput,
} from './auth.dto';
import { authError } from './auth.errors';
import { SessionUser, toSessionUser } from './session-user';

export type Session = { user: SessionUser; token: string };

export const DELETED_NAME = "O'chirilgan foydalanuvchi";

const MASTER_OPEN_STATUSES: readonly OrderStatus[] = [
  'ASSIGNED',
  'ACCEPTED',
  'ON_THE_WAY',
  'IN_PROGRESS',
  'DONE_BY_MASTER',
];

@Injectable()
export class AuthService {
  private readonly cost: number;
  private readonly dummyHash: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {
    this.cost = Number.parseInt(process.env.BCRYPT_COST ?? '12', 10);
    this.dummyHash = bcrypt.hashSync(randomUUID(), this.cost);
  }

  async register(input: RegisterInput): Promise<Session> {
    const taken = await this.prisma.user.findUnique({ where: { phone: input.phone }, select: { id: true } });
    if (taken) throw authError('PHONE_TAKEN');
    const passwordHash = await bcrypt.hash(input.password, this.cost);
    try {
      const created = await this.prisma.user.create({
        data: {
          phone: input.phone,
          passwordHash,
          fullName: input.fullName,
          role: 'CUSTOMER',
        },
        include: { masterProfile: true },
      });
      return { user: toSessionUser(created), token: await this.sign(created) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw authError('PHONE_TAKEN');
      throw error;
    }
  }

  async login(input: LoginInput): Promise<Session> {
    const found = input.phone
      ? await this.prisma.user.findUnique({ where: { phone: input.phone }, include: { masterProfile: true } })
      : null;
    const matches = await this.matches(input.password, found?.passwordHash ?? this.dummyHash);
    if (!found || !matches) throw authError('BAD_CREDENTIALS');
    if (found.masterProfile?.status === 'SUSPENDED') throw authError('ACCOUNT_SUSPENDED');
    return { user: toSessionUser(found), token: await this.sign(found) };
  }

  async changePassword(userId: number, input: ChangePasswordInput): Promise<Session> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw authError('UNAUTHENTICATED');
    if (!(await this.matches(input.currentPassword, user.passwordHash))) throw authError('PASSWORD_WRONG');
    if (input.newPassword === input.currentPassword) throw authError('PASSWORD_SAME');
    const passwordHash = await bcrypt.hash(input.newPassword, this.cost);
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, sessionVersion: user.sessionVersion, deletedAt: null },
      data: { passwordHash, mustChangePassword: false, sessionVersion: { increment: 1 } },
    });
    if (count === 0) throw authError('UNAUTHENTICATED');
    const updated = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { masterProfile: true },
    });
    return { user: toSessionUser(updated), token: await this.sign(updated) };
  }

  async deleteAccount(userId: number, input: DeleteAccountInput): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw authError('UNAUTHENTICATED');
    if (user.role === 'ADMIN') throw authError('FORBIDDEN');
    if (!(await this.matches(input.password, user.passwordHash))) throw authError('BAD_CREDENTIALS');
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), this.cost);
    const master = user.role === 'MASTER';
    const active: Prisma.OrderWhereInput = master
      ? { masterId: userId, status: { in: [...MASTER_OPEN_STATUSES] } }
      : { customerId: userId, status: { notIn: [...FINAL_STATUSES] } };
    const profileId = await this.prisma.$transaction(async (tx) => {
      if (master) await tx.$queryRaw`SELECT "id" FROM "MasterProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      if ((await tx.order.count({ where: active })) > 0) throw authError('ACCOUNT_HAS_ACTIVE_ORDERS');
      if (master && (await tx.order.count({ where: { ...UNPAID_FEE_WHERE, masterId: userId } })) > 0)
        throw authError('ACCOUNT_HAS_UNPAID_FEES');
      await tx.address.deleteMany({ where: { userId } });
      const profile = await tx.masterProfile.findUnique({ where: { userId }, select: { id: true } });
      if (profile) await tx.masterProfile.delete({ where: { id: profile.id } });
      await tx.user.update({
        where: { id: userId },
        data: {
          fullName: DELETED_NAME,
          phone: `deleted-${userId}-${randomBytes(8).toString('hex')}`,
          passwordHash,
          sessionVersion: { increment: 1 },
          deletedAt: new Date(),
        },
      });
      return profile?.id ?? null;
    });
    if (profileId !== null) await rm(masterDir(profileId), { recursive: true, force: true });
  }

  async logout(token: unknown): Promise<void> {
    if (typeof token !== 'string' || token === '') return;
    let payload: { sub?: unknown; sv?: unknown };
    try {
      payload = await this.jwt.verifyAsync<{ sub?: unknown; sv?: unknown }>(token);
    } catch {
      return;
    }
    if (typeof payload.sub !== 'number' || typeof payload.sv !== 'number') return;
    await this.prisma.user.updateMany({
      where: { id: payload.sub, sessionVersion: payload.sv },
      data: { sessionVersion: { increment: 1 } },
    });
  }

  private async matches(password: string | null, hash: string): Promise<boolean> {
    const matches = await bcrypt.compare(password ?? '', hash);
    return matches && password !== null && Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES;
  }

  private sign(user: Pick<User, 'id' | 'role' | 'sessionVersion'>): Promise<string> {
    return this.jwt.signAsync({ sub: user.id, role: user.role, sv: user.sessionVersion });
  }
}
