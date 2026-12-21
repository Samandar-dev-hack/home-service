import { MasterStatus, OrderStatus, Prisma, ServiceCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const ACTIVE_STATUSES: readonly OrderStatus[] = ['ASSIGNED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS'];
export const MAX_ACTIVE = 3;

export type MasterAccess = {
  id: number;
  status: MasterStatus;
  categories: ServiceCategory[];
  districtIds: number[];
};

export async function loadMasterAccess(prisma: PrismaService, userId: number): Promise<MasterAccess | null> {
  const profile = await prisma.masterProfile.findUnique({
    where: { userId },
    select: { id: true, status: true, categories: true, districts: { select: { districtId: true } } },
  });
  if (!profile) return null;
  return {
    id: profile.id,
    status: profile.status,
    categories: profile.categories,
    districtIds: profile.districts.map((district) => district.districtId),
  };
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
