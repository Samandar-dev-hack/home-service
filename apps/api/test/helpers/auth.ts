import { PrismaClient, ServiceCategory } from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';

type Client = { post(url: string): request.Test };

export type RegisterBody = { phone: string; password: string; fullName: string; role: string };

export function registerUser(client: Client, body: RegisterBody): request.Test {
  return client.post('/api/auth/register').send(body);
}

export async function createMaster(
  body: RegisterBody,
  categories: ServiceCategory[] = ['elektr'],
): Promise<number> {
  const prisma = new PrismaClient();
  try {
    const cost = Number.parseInt(process.env.BCRYPT_COST ?? '12', 10);
    const user = await prisma.user.create({
      data: {
        phone: body.phone,
        passwordHash: await bcrypt.hash(body.password, cost),
        fullName: body.fullName,
        role: 'MASTER',
        masterProfile: {
          create: {
            categories,
            appliedAt: new Date(),
            subscribedUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        },
      },
      select: { id: true },
    });
    return user.id;
  } finally {
    await prisma.$disconnect();
  }
}

export async function signedIn(server: Parameters<typeof request.agent>[0], body: RegisterBody) {
  const agent = request.agent(server);
  if (body.role === 'MASTER') {
    const id = await createMaster(body);
    const res = await agent.post('/api/auth/login').send({ phone: body.phone, password: body.password });
    if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
    return { agent, id };
  }
  const res = await registerUser(agent, body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status}`);
  return { agent, id: res.body.user.id as number };
}

export const customerA = {
  phone: '+998901234567',
  password: 'parol12345',
  fullName: 'Ali Valiyev',
  role: 'CUSTOMER',
};
export const customerB = {
  phone: '+998907654321',
  password: 'parol12345',
  fullName: 'Vali Aliyev',
  role: 'CUSTOMER',
};
export const masterA = {
  phone: '+998901112233',
  password: 'parol12345',
  fullName: 'Jasur Karimov',
  role: 'MASTER',
};
