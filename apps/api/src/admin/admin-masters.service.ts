import { Injectable, NotFoundException } from '@nestjs/common';
import { MasterStatus, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { authError } from '../auth/auth.errors';
import { httpError } from '../common/http-errors';
import { ACTIVE_STATUSES, RELEASED, activeCounts, assertDistricts } from '../master/master-access';
import { MasterErrorCode, masterError } from '../master/master.errors';
import {
  ADMIN_MASTER_INCLUDE,
  AdminMasterDetail,
  AdminMasterView,
  NO_RATING,
  toAdminMaster,
} from '../master/master.view';
import { SUBSCRIPTION_DAYS, extendFrom } from '../master/subscription';
import { ratingsOf } from '../master/ratings';
import { PrismaService } from '../prisma/prisma.service';
import { generatePassword, searchWhere } from './admin-users.service';
import { MasterInput, MasterPatch } from './admin.dto';

const STATUSES: readonly MasterStatus[] = Object.values(MasterStatus);
const NOT_SUSPENDED: readonly MasterStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

type Step = {
  from: readonly MasterStatus[];
  refused: MasterErrorCode;
  data: Prisma.MasterProfileUncheckedUpdateManyInput;
  releaseNote?: string;
  endSessions?: boolean;
};

export function parseMasterStatus(value: unknown): MasterStatus | null {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !(STATUSES as readonly string[]).includes(value))
    throw httpError('BAD_REQUEST');
  return value as MasterStatus;
}

@Injectable()
export class AdminMastersService {
  private readonly cost = Number.parseInt(process.env.BCRYPT_COST ?? '12', 10);

  constructor(private readonly prisma: PrismaService) {}

  list(status: MasterStatus | null, query: string): Promise<AdminMasterView[]> {
    return this.views({ ...(status ? { status } : {}), user: { role: 'MASTER', ...searchWhere(query) } });
  }

  async get(userId: number): Promise<AdminMasterView> {
    const [master] = await this.views({ userId, user: { role: 'MASTER' } });
    if (!master) throw new NotFoundException();
    return master;
  }

  async detail(userId: number): Promise<AdminMasterDetail> {
    const master = await this.get(userId);
    const payments = await this.prisma.subscriptionPayment.findMany({
      where: { masterId: userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        amount: true,
        startsAt: true,
        endsAt: true,
        createdAt: true,
        createdBy: { select: { fullName: true } },
      },
    });
    return {
      ...master,
      payments: payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount,
        startsAt: payment.startsAt.toISOString(),
        endsAt: payment.endsAt.toISOString(),
        createdAt: payment.createdAt.toISOString(),
        createdBy: payment.createdBy?.fullName ?? null,
      })),
    };
  }

  async extendSubscription(adminId: number, userId: number, amount: number): Promise<AdminMasterDetail> {
    await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: number; subscribedUntil: Date | null }[]>`
        SELECT p."id", p."subscribedUntil" FROM "MasterProfile" p
        JOIN "User" u ON u."id" = p."userId"
        WHERE p."userId" = ${userId} AND u."role" = 'MASTER' FOR UPDATE OF p`;
      if (!locked) throw new NotFoundException();
      const { startsAt, endsAt } = extendFrom(locked.subscribedUntil, new Date());
      await tx.masterProfile.update({ where: { id: locked.id }, data: { subscribedUntil: endsAt } });
      await tx.subscriptionPayment.create({
        data: { masterId: userId, amount, days: SUBSCRIPTION_DAYS, startsAt, endsAt, createdById: adminId },
      });
    });
    return this.detail(userId);
  }

  async create(input: MasterInput): Promise<{ master: AdminMasterView; password: string }> {
    await assertDistricts(this.prisma, input.districtIds);
    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, this.cost);
    const now = new Date();
    try {
      const user = await this.prisma.user.create({
        data: {
          phone: input.phone,
          passwordHash,
          fullName: input.fullName,
          role: 'MASTER',
          mustChangePassword: true,
          masterProfile: {
            create: {
              status: 'APPROVED',
              categories: input.categories,
              about: input.about,
              appliedAt: now,
              verifiedAt: now,
              districts: { create: input.districtIds.map((districtId) => ({ districtId })) },
            },
          },
        },
        select: { id: true },
      });
      return { master: await this.get(user.id), password };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw authError('PHONE_TAKEN');
      throw error;
    }
  }

  async update(userId: number, patch: MasterPatch): Promise<AdminMasterView> {
    const profile = await this.prisma.masterProfile.findFirst({
      where: { userId, user: { role: 'MASTER' } },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException();
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: patch.fullName,
        masterProfile: patch.categories ? { update: { categories: patch.categories } } : undefined,
      },
    });
    return this.get(userId);
  }

  async approve(userId: number): Promise<AdminMasterView> {
    const profile = await this.prisma.masterProfile.findFirst({
      where: { userId, user: { role: 'MASTER' } },
      select: { appliedAt: true },
    });
    if (!profile) throw new NotFoundException();
    if (!profile.appliedAt) throw masterError('APPLICATION_INCOMPLETE');
    return this.move(userId, {
      from: NOT_SUSPENDED,
      refused: 'MASTER_SUSPENDED',
      data: { status: 'APPROVED', verifiedAt: new Date() },
    });
  }

  reject(userId: number): Promise<AdminMasterView> {
    return this.move(userId, {
      from: NOT_SUSPENDED,
      refused: 'MASTER_SUSPENDED',
      data: { status: 'REJECTED' },
      releaseNote: 'master-rejected',
    });
  }

  suspend(userId: number, reason: string): Promise<AdminMasterView> {
    return this.move(userId, {
      from: ['APPROVED'],
      refused: 'MASTER_NOT_ACTIVE',
      data: { status: 'SUSPENDED', suspendedAt: new Date(), suspendReason: reason },
      releaseNote: 'master-suspended',
      endSessions: true,
    });
  }

  resume(userId: number): Promise<AdminMasterView> {
    return this.move(userId, {
      from: ['SUSPENDED'],
      refused: 'MASTER_NOT_SUSPENDED',
      data: { status: 'APPROVED', suspendedAt: null, suspendReason: null },
    });
  }

  private async views(where: Prisma.MasterProfileWhereInput): Promise<AdminMasterView[]> {
    const profiles = await this.prisma.masterProfile.findMany({
      where,
      orderBy: [{ appliedAt: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
      include: ADMIN_MASTER_INCLUDE,
    });
    const ids = profiles.map((profile) => profile.userId);
    const [ratings, active] = await Promise.all([
      ratingsOf(this.prisma, ids),
      activeCounts(this.prisma, ids),
    ]);
    return profiles.map((profile) =>
      toAdminMaster(profile, ratings.get(profile.userId) ?? NO_RATING, active.get(profile.userId) ?? 0),
    );
  }

  private async move(userId: number, step: Step): Promise<AdminMasterView> {
    await this.prisma.$transaction(async (tx) => {
      const master = { userId, user: { role: 'MASTER' } } satisfies Prisma.MasterProfileWhereInput;
      const { count } = await tx.masterProfile.updateMany({
        where: { ...master, status: { in: [...step.from] } },
        data: step.data,
      });
      if (count === 0) {
        if ((await tx.masterProfile.count({ where: master })) === 0) throw new NotFoundException();
        throw masterError(step.refused);
      }
      if (step.endSessions) {
        await tx.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } });
      }
      if (step.releaseNote) await this.release(tx, userId, step.releaseNote);
    });
    return this.get(userId);
  }

  private async release(tx: Prisma.TransactionClient, userId: number, note: string): Promise<void> {
    const active = await tx.$queryRaw<{ id: number }[]>`
      SELECT "id" FROM "Order" WHERE "masterId" = ${userId} AND "status"::text = ANY(${[...ACTIVE_STATUSES]}) FOR UPDATE`;
    if (active.length === 0) return;
    const ids = active.map((order) => order.id);
    await tx.order.updateMany({ where: { id: { in: ids } }, data: RELEASED });
    await tx.orderEvent.createMany({
      data: ids.map((orderId) => ({ orderId, status: 'NEW' as const, actorId: null, note })),
    });
  }
}
