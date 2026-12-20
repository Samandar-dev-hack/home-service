import { homePathFor } from './home-path';
import type { Role } from './types';

const BASE = 'https://home-service.invalid';

export function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return null;
  }
  try {
    const url = new URL(value, BASE);
    return url.origin === BASE ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}

export function nextFor(role: Role, value: string | null): string | null {
  const next = safeNext(value);
  if (!next) {
    return null;
  }
  const home = homePathFor(role);
  return next === home || next.startsWith(`${home}/`) || next.startsWith(`${home}?`) ? next : null;
}

export function withNext(path: string, value: string | null): string {
  const next = safeNext(value);
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
