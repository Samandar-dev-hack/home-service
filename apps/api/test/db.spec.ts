import { PrismaClient } from '@prisma/client';
import { resetDb } from './helpers/db';

describe('database', () => {
  const prisma = new PrismaClient();

  beforeEach(async () => {
    await resetDb(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects a second user with the same phone', async () => {
    await prisma.user.create({
      data: { phone: '+998901234567', passwordHash: 'x', fullName: 'A', role: 'CUSTOMER' },
    });
    await expect(
      prisma.user.create({
        data: { phone: '+998901234567', passwordHash: 'y', fullName: 'B', role: 'MASTER' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('has no email column, no code table and the order tables', async () => {
    const columns = await prisma.$queryRaw<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'User'`;
    expect(columns.map((c) => c.column_name).sort()).toEqual(
      [
        'createdAt',
        'deletedAt',
        'fullName',
        'id',
        'mustChangePassword',
        'passwordHash',
        'phone',
        'role',
        'sessionVersion',
        'telegramChatId',
      ].sort(),
    );
    const tables = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_name <> '_prisma_migrations'`;
    expect(tables.map((t) => t.table_name).sort()).toEqual(
      [
        'Address',
        'Complaint',
        'District',
        'MasterDistrict',
        'MasterDocument',
        'MasterProfile',
        'Order',
        'OrderEvent',
        'OrderMessage',
        'OrderPhoto',
        'PasswordReset',
        'OrderWorkPhoto',
        'Review',
        'Service',
        'SubscriptionPayment',
        'TelegramLink',
        'User',
      ].sort(),
    );
    const types = await prisma.$queryRaw<{ typname: string }[]>`
      SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = current_schema() AND t.typtype = 'e'`;
    expect(types.map((t) => t.typname).sort()).toEqual(
      [
        'ComplaintKind',
        'MasterStatus',
        'OrderStatus',
        'PaymentMethod',
        'PriceKind',
        'QuoteStatus',
        'Role',
        'ServiceCategory',
        'TimeSlot',
      ].sort(),
    );
  });

  it('starts a master profile as PENDING and deletes it with the user', async () => {
    const u = await prisma.user.create({
      data: {
        phone: '+998901112233',
        passwordHash: 'x',
        fullName: 'Usta',
        role: 'MASTER',
        masterProfile: { create: {} },
      },
      include: { masterProfile: true },
    });
    expect(u.masterProfile?.status).toBe('PENDING');
    await prisma.user.delete({ where: { id: u.id } });
    expect(await prisma.masterProfile.count()).toBe(0);
  });

  it('gives a master profile no categories, no districts and an empty about by default', async () => {
    const user = await prisma.user.create({
      data: { phone: '+998901112233', passwordHash: 'x', fullName: 'Usta', role: 'MASTER' },
    });
    await prisma.$executeRaw`INSERT INTO "MasterProfile" ("userId") VALUES (${user.id})`;
    const profile = await prisma.masterProfile.findUniqueOrThrow({
      where: { userId: user.id },
      include: { districts: true, documents: true },
    });
    expect(profile).toMatchObject({
      status: 'PENDING',
      categories: [],
      about: '',
      appliedAt: null,
      districts: [],
      documents: [],
    });
    const district = await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } });
    await prisma.masterDistrict.create({ data: { masterProfileId: profile.id, districtId: district.id } });
    await expect(
      prisma.masterDistrict.create({ data: { masterProfileId: profile.id, districtId: district.id } }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await prisma.masterDocument.create({
      data: { masterProfileId: profile.id, fileName: 'a.jpg', mime: 'image/jpeg', size: 1 },
    });
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.masterDistrict.count()).toBe(0);
    expect(await prisma.masterDocument.count()).toBe(0);
  });

  it('adds a payment method to orders, CASH by default, and an optional payout card to masters', async () => {
    const columns = await prisma.$queryRaw<
      {
        table_name: string;
        column_name: string;
        is_nullable: string;
        udt_name: string;
        column_default: string | null;
      }[]
    >`
      SELECT table_name, column_name, is_nullable, udt_name, column_default FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'Order' AND column_name = 'paymentMethod')
          OR (table_name = 'MasterProfile' AND column_name = 'payoutCard'))
      ORDER BY table_name`;
    expect(columns).toEqual([
      {
        table_name: 'MasterProfile',
        column_name: 'payoutCard',
        is_nullable: 'YES',
        udt_name: 'text',
        column_default: null,
      },
      {
        table_name: 'Order',
        column_name: 'paymentMethod',
        is_nullable: 'NO',
        udt_name: 'PaymentMethod',
        column_default: `'CASH'::"PaymentMethod"`,
      },
    ]);
  });

  it('adds nullable work report columns to orders', async () => {
    const columns = await prisma.$queryRaw<{ column_name: string; is_nullable: string; data_type: string }[]>`
      SELECT column_name, is_nullable, data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'Order'
        AND column_name IN ('materialsAmount', 'masterNote', 'doneAt', 'confirmedAt')
      ORDER BY column_name`;
    expect(columns).toEqual([
      { column_name: 'confirmedAt', is_nullable: 'YES', data_type: 'timestamp without time zone' },
      { column_name: 'doneAt', is_nullable: 'YES', data_type: 'timestamp without time zone' },
      { column_name: 'masterNote', is_nullable: 'YES', data_type: 'text' },
      { column_name: 'materialsAmount', is_nullable: 'YES', data_type: 'integer' },
    ]);
  });

  it('gives addresses saved before the house field an empty house and no coordinates', async () => {
    const user = await prisma.user.create({
      data: { phone: '+998901234567', passwordHash: 'x', fullName: 'A', role: 'CUSTOMER' },
    });
    const district = await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } });
    await prisma.$executeRaw`INSERT INTO "Address" ("userId", "districtId", "street") VALUES (${user.id}, ${district.id}, 'Eski 5')`;
    const row = await prisma.address.findFirstOrThrow({ where: { userId: user.id } });
    expect(row).toMatchObject({ street: 'Eski 5', house: '', latitude: null, longitude: null });
    const columns = await prisma.$queryRaw<
      { table_name: string; column_name: string; is_nullable: string; data_type: string }[]
    >`
      SELECT table_name, column_name, is_nullable, data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND column_name IN ('house', 'latitude', 'longitude')
      ORDER BY table_name, column_name`;
    expect(columns).toEqual([
      { table_name: 'Address', column_name: 'house', is_nullable: 'NO', data_type: 'text' },
      { table_name: 'Address', column_name: 'latitude', is_nullable: 'YES', data_type: 'double precision' },
      { table_name: 'Address', column_name: 'longitude', is_nullable: 'YES', data_type: 'double precision' },
      { table_name: 'Order', column_name: 'latitude', is_nullable: 'YES', data_type: 'double precision' },
      { table_name: 'Order', column_name: 'longitude', is_nullable: 'YES', data_type: 'double precision' },
    ]);
  });

  it('keeps the seeded districts and services when the database is reset', async () => {
    await resetDb(prisma);
    expect(await prisma.district.count()).toBe(12);
    expect(await prisma.service.count()).toBe(48);
  });
});
