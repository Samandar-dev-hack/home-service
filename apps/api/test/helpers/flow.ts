import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { ensureAdmin } from '../../src/admin/ensure-admin';
import { RegisterBody, signedIn } from './auth';

export type Agent = ReturnType<typeof request.agent>;
export type Account = { agent: Agent; id: number };
type Server = ReturnType<INestApplication['getHttpServer']>;

export const DAY = 24 * 60 * 60 * 1000;
export const admin = { phone: '+998907770000', password: 'admin-parol-1', fullName: 'Admin' };
export const masterB = {
  phone: '+998903334455',
  password: 'parol12345',
  fullName: 'Bobur Aliyev',
  role: 'MASTER',
};

let keySeq = 0;

export async function chilonzorId(prisma: PrismaClient): Promise<number> {
  return (await prisma.district.findUniqueOrThrow({ where: { slug: 'chilonzor' } })).id;
}

export async function placeOrder(
  agent: Agent,
  districtId: number,
  serviceKey = 'elektrSocket',
  urgent = false,
): Promise<number> {
  keySeq += 1;
  const res = await agent.post('/api/orders').send({
    serviceKey,
    description: 'Rozetka ishlamayapti',
    urgent,
    timeSlot: urgent ? 'ASAP' : 'TODAY',
    clientKey: `flow-key-${keySeq}-${Date.now()}`,
    address: { districtId, street: 'Bunyodkor', house: '12', latitude: 41.3, longitude: 69.2 },
  });
  if (res.status !== 201) throw new Error(`order failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.order.id as number;
}

export async function approvedMaster(
  server: Server,
  prisma: PrismaClient,
  body: RegisterBody,
  districtId: number,
): Promise<Account> {
  const account = await signedIn(server, body);
  const res = await account.agent
    .put('/api/master/profile')
    .send({ categories: ['elektr'], districtIds: [districtId], about: '' });
  if (res.status !== 200) throw new Error(`profile failed: ${res.status}`);
  await prisma.masterProfile.update({ where: { userId: account.id }, data: { status: 'APPROVED' } });
  return account;
}

async function step(agent: Agent, url: string, body?: object): Promise<void> {
  const res = await agent.post(url).send(body ?? {});
  if (res.status !== 200) throw new Error(`${url} failed: ${res.status} ${JSON.stringify(res.body)}`);
}

export async function doneOrder(
  master: Account,
  customer: Account,
  districtId: number,
  options: { serviceKey?: string; urgent?: boolean; quote?: number; materials?: number } = {},
): Promise<number> {
  const orderId = await placeOrder(customer.agent, districtId, options.serviceKey, options.urgent);
  return finishOrder(master, customer, orderId, options);
}

export async function finishOrder(
  master: Account,
  customer: Account,
  orderId: number,
  options: { quote?: number; materials?: number } = {},
): Promise<number> {
  const current = await master.agent.get(`/api/master/orders/${orderId}`);
  if (current.status !== 200 || current.body.order.status === 'ASSIGNED') {
    if (current.status === 200) await step(master.agent, `/api/master/orders/${orderId}/accept`);
    else await step(master.agent, `/api/master/orders/${orderId}/take`);
  }
  await step(master.agent, `/api/master/orders/${orderId}/on-the-way`, { etaMinutes: 20 });
  if (options.quote !== undefined) {
    await step(master.agent, `/api/master/orders/${orderId}/quote`, {
      amount: options.quote,
      note: 'Ish hajmi',
    });
    await step(customer.agent, `/api/orders/${orderId}/quote/approve`);
  }
  await step(master.agent, `/api/master/orders/${orderId}/start`);
  await step(
    master.agent,
    `/api/master/orders/${orderId}/finish`,
    options.materials === undefined ? {} : { materialsAmount: options.materials },
  );
  return orderId;
}

export async function confirmedOrder(
  master: Account,
  customer: Account,
  districtId: number,
  options: { serviceKey?: string; urgent?: boolean; quote?: number; materials?: number } = {},
): Promise<number> {
  const orderId = await doneOrder(master, customer, districtId, options);
  await step(customer.agent, `/api/orders/${orderId}/confirm`);
  return orderId;
}

export async function adminAgent(server: Server, prisma: PrismaClient): Promise<Agent> {
  await ensureAdmin(prisma, admin);
  const agent = request.agent(server);
  const res = await agent.post('/api/auth/login').send({ phone: admin.phone, password: admin.password });
  if (res.status !== 200) throw new Error(`admin login failed: ${res.status}`);
  return agent;
}

export async function ageConfirmation(prisma: PrismaClient, orderId: number, days: number): Promise<void> {
  await prisma.order.update({
    where: { id: orderId },
    data: { confirmedAt: new Date(Date.now() - days * DAY) },
  });
}
