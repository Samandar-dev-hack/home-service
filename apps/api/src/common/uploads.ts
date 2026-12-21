import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

function apiRoot(): string {
  let dir = __dirname;
  while (!existsSync(join(dir, 'package.json')) && dirname(dir) !== dir) dir = dirname(dir);
  return dir;
}

export function uploadDir(...parts: string[]): string {
  return join(resolve(process.env.UPLOAD_DIR ?? join(apiRoot(), 'uploads')), ...parts);
}

export function orderDir(orderId: number): string {
  return uploadDir('orders', String(orderId));
}
