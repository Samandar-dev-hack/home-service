import { PrismaClient } from '@prisma/client';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ensureAdmin } from '../src/admin/ensure-admin';

async function main(): Promise<void> {
  const envFile = join(process.cwd(), '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const { ADMIN_PHONE, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
  if (!ADMIN_PHONE || !ADMIN_PASSWORD || !ADMIN_NAME) {
    throw new Error("ADMIN_PHONE, ADMIN_PASSWORD va ADMIN_NAME apps/api/.env (serverda .env.production) faylida to'ldirilishi shart");
  }
  const prisma = new PrismaClient();
  try {
    const result = await ensureAdmin(prisma, {
      phone: ADMIN_PHONE,
      password: ADMIN_PASSWORD,
      fullName: ADMIN_NAME,
    });
    console.log(result === 'created' ? 'Admin yaratildi' : 'Admin allaqachon bor');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Noma'lum xato");
  process.exit(1);
});
