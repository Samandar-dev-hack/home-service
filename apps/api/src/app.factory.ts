import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { bodyParseErrorHandler } from './body-parse-error';
import { ErrorFilter } from './error.filter';

const MIN_JWT_SECRET_LENGTH = 32;

function assertJwtSecret(): void {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET yo'q yoki ${MIN_JWT_SECRET_LENGTH} belgidan qisqa: ilova ishga tushmaydi`);
  }
}

const MAX_PROXY_HOPS = 10;

function proxyHops(): number {
  const raw = process.env.TRUST_PROXY;
  if (raw === undefined || raw === '') return 0;
  const hops = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isInteger(hops) || hops > MAX_PROXY_HOPS) {
    throw new Error(`TRUST_PROXY 0 dan ${MAX_PROXY_HOPS} gacha butun son bo'lishi kerak`);
  }
  return hops;
}

export async function createApp(): Promise<INestApplication> {
  assertJwtSecret();
  const hops = proxyHops();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn'],
    bodyParser: false,
  });
  if (hops > 0) app.set('trust proxy', hops);
  app.setGlobalPrefix('api');
  app.useBodyParser('json');
  app.use(bodyParseErrorHandler);
  app.use(cookieParser());
  app.useGlobalFilters(new ErrorFilter());
  return app;
}
