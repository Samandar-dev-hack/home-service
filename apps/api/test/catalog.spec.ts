import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/app.factory';

const SERVICES = [
  { key: 'elektrSocket', category: 'elektr', priceKind: 'FIXED', amount: 60000 },
  { key: 'elektrLamp', category: 'elektr', priceKind: 'FIXED', amount: 100000 },
  { key: 'elektrBreaker', category: 'elektr', priceKind: 'FIXED', amount: 80000 },
  { key: 'elektrWiring', category: 'elektr', priceKind: 'FIXED', amount: 100000 },
  { key: 'elektrLine', category: 'elektr', priceKind: 'FROM', amount: 150000 },
  { key: 'elektrOther', category: 'elektr', priceKind: 'ON_SITE', amount: null },
  { key: 'santexnikaTap', category: 'santexnika', priceKind: 'FIXED', amount: 100000 },
  { key: 'santexnikaLeak', category: 'santexnika', priceKind: 'FROM', amount: 120000 },
  { key: 'santexnikaToilet', category: 'santexnika', priceKind: 'FROM', amount: 150000 },
  { key: 'santexnikaHeater', category: 'santexnika', priceKind: 'FROM', amount: 250000 },
  { key: 'santexnikaClog', category: 'santexnika', priceKind: 'FIXED', amount: 100000 },
  { key: 'santexnikaOther', category: 'santexnika', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelSealant', category: 'kafel', priceKind: 'FIXED', amount: 150000 },
  { key: 'kafelReplace', category: 'kafel', priceKind: 'FROM', amount: 200000 },
  { key: 'kafelGrout', category: 'kafel', priceKind: 'FROM', amount: 200000 },
  { key: 'kafelBath', category: 'kafel', priceKind: 'FROM', amount: 450000 },
  { key: 'kafelLay', category: 'kafel', priceKind: 'FROM', amount: 550000 },
  { key: 'kafelBathtub', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelSink', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelToilet', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelWallToilet', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelMixer', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelMirror', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'kafelOther', category: 'kafel', priceKind: 'ON_SITE', amount: null },
  { key: 'eshikLock', category: 'eshik', priceKind: 'FIXED', amount: 100000 },
  { key: 'eshikAdjust', category: 'eshik', priceKind: 'FROM', amount: 80000 },
  { key: 'eshikCloser', category: 'eshik', priceKind: 'FIXED', amount: 150000 },
  { key: 'eshikInterior', category: 'eshik', priceKind: 'FROM', amount: 300000 },
  { key: 'eshikEntrance', category: 'eshik', priceKind: 'FROM', amount: 500000 },
  { key: 'eshikOther', category: 'eshik', priceKind: 'ON_SITE', amount: null },
  { key: 'dezTarakan', category: 'dezinfeksiya', priceKind: 'FROM', amount: 300000 },
  { key: 'dezKlop', category: 'dezinfeksiya', priceKind: 'FROM', amount: 350000 },
  { key: 'dezRat', category: 'dezinfeksiya', priceKind: 'FROM', amount: 400000 },
  { key: 'dezInsects', category: 'dezinfeksiya', priceKind: 'FROM', amount: 300000 },
  { key: 'dezVirus', category: 'dezinfeksiya', priceKind: 'FROM', amount: 300000 },
  { key: 'dezOther', category: 'dezinfeksiya', priceKind: 'ON_SITE', amount: null },
  { key: 'mebelAssembly', category: 'mebel', priceKind: 'FROM', amount: 200000 },
  { key: 'mebelKitchen', category: 'mebel', priceKind: 'FROM', amount: 400000 },
  { key: 'mebelRepair', category: 'mebel', priceKind: 'FROM', amount: 100000 },
  { key: 'mebelDisassemble', category: 'mebel', priceKind: 'FROM', amount: 150000 },
  { key: 'mebelShelf', category: 'mebel', priceKind: 'FROM', amount: 80000 },
  { key: 'mebelOther', category: 'mebel', priceKind: 'ON_SITE', amount: null },
  { key: 'malyarkaPaint', category: 'malyarka', priceKind: 'FROM', amount: 300000 },
  { key: 'malyarkaPutty', category: 'malyarka', priceKind: 'FROM', amount: 650000 },
  { key: 'malyarkaCeiling', category: 'malyarka', priceKind: 'FROM', amount: 450000 },
  { key: 'malyarkaWallpaper', category: 'malyarka', priceKind: 'FROM', amount: 300000 },
  { key: 'malyarkaPatch', category: 'malyarka', priceKind: 'FROM', amount: 150000 },
  { key: 'malyarkaOther', category: 'malyarka', priceKind: 'ON_SITE', amount: null },
];

const DISTRICT_SLUGS = [
  'bektemir',
  'chilonzor',
  'mirobod',
  'mirzo-ulugbek',
  'olmazor',
  'sergeli',
  'shayxontohur',
  'uchtepa',
  'yakkasaroy',
  'yangihayot',
  'yashnobod',
  'yunusobod',
];

describe('catalog and districts', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await prisma.service.updateMany({ data: { active: true } });
    await app.close();
    await prisma.$disconnect();
  });

  it('lists the 48 services with their prices in order, without signing in', async () => {
    const res = await request(app.getHttpServer()).get('/api/catalog');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ services: SERVICES });
  });

  it('hides an inactive service', async () => {
    await prisma.service.update({ where: { key: 'elektrLamp' }, data: { active: false } });
    const res = await request(app.getHttpServer()).get('/api/catalog');
    await prisma.service.update({ where: { key: 'elektrLamp' }, data: { active: true } });
    expect(res.body.services.map((s: { key: string }) => s.key)).not.toContain('elektrLamp');
    expect(res.body.services).toHaveLength(47);
  });

  it('lists the 12 Tashkent districts in order, without signing in', async () => {
    const res = await request(app.getHttpServer()).get('/api/districts');
    expect(res.status).toBe(200);
    expect(res.body.districts.map((d: { slug: string }) => d.slug)).toEqual(DISTRICT_SLUGS);
    for (const district of res.body.districts) {
      expect(Object.keys(district).sort()).toEqual(['id', 'slug']);
      expect(Number.isInteger(district.id)).toBe(true);
    }
    expect(await prisma.district.count({ where: { city: 'toshkent' } })).toBe(12);
  });
});
