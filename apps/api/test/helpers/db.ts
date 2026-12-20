import { PrismaClient } from '@prisma/client';

export async function resetDb(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "OrderWorkPhoto", "OrderPhoto", "OrderEvent", "Order", "Address", "MasterDocument", "MasterDistrict", "MasterProfile", "User" RESTART IDENTITY CASCADE',
  );
}
