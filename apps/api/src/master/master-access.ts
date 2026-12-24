import { MasterStatus, OrderStatus, Prisma, ServiceCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { masterError } from './master.errors';

export const ACTIVE_STATUSES: readonly OrderStatus[] = ['ACCEPTED'];
export const MAX_ACTIVE = 3;
export const RELEASED = {
  status: 'NEW',
  masterId: null,
  etaMinutes: null,
  etaSetAt: null,
  quoteAmount: null,
  quoteNote: null,
  quoteStatus: null,
  quoteSentAt: null,
} satisfies Prisma.OrderUncheckedUpdateManyInput;

export type MasterAccess = {
  id: number;
  status: MasterStatus;
  categories: ServiceCategory[];
  districtIds: number[];
  subscribedUntil: Date | null;
};

export async function loadMasterAccess(prisma: PrismaService, userId: number): Promise<MasterAccess | null> {
  const profile = await prisma.masterProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      status: true,
      categories: true,
      subscribedUntil: true,
      districts: { select: { districtId: true } },
    },
  });
  if (!profile) return null;
  return {
    id: profile.id,
    status: profile.status,
    categories: profile.categories,
    districtIds: profile.districts.map((district) => district.districtId),
    subscribedUntil: profile.subscribedUntil,
  };
}

export async function activeCounts(prisma: PrismaService, masterIds: number[]): Promise<Map<number, number>> {
  const rows = await prisma.order.groupBy({
    by: ['masterId'],
    where: { masterId: { in: masterIds }, status: { in: [...ACTIVE_STATUSES] } },
    _count: { _all: true },
  });
  const counts = new Map<number, number>();
  for (const row of rows) {
    if (row.masterId !== null) counts.set(row.masterId, row._count._all);
  }
  return counts;
}

export async function assertDistricts(prisma: PrismaService, districtIds: number[]): Promise<void> {
  const known = await prisma.district.count({ where: { id: { in: districtIds } } });
  if (known !== districtIds.length) throw masterError('DISTRICTS_INVALID');
}

export function availableWhere(access: MasterAccess): Prisma.OrderWhereInput {
  return {
    status: 'NEW',
    masterId: null,
    category: { in: access.categories },
    districtId: { in: access.districtIds },
  };
}

export function eligibleMasterWhere(order: { category: ServiceCategory; districtId: number }) {
  return {
    status: 'APPROVED',
    user: { role: 'MASTER' },
    categories: { has: order.category },
    districts: { some: { districtId: order.districtId } },
  } satisfies Prisma.MasterProfileWhereInput;
}

export function masterPhotoWhere(userId: number, access: MasterAccess | null): Prisma.OrderWhereInput {
  const own: Prisma.OrderWhereInput = { masterId: userId };
  if (access?.status !== 'APPROVED') return own;
  return { OR: [own, availableWhere(access)] };
}
