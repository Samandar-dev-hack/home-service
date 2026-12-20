import { z } from 'zod';
import { isText } from '../common/parse';
import { AuthErrorCode, authError } from './auth.errors';
import { normalizePhone } from './phone';

export const MAX_PASSWORD_BYTES = 72;
const MIN_PASSWORD_CHARS = 8;
const REGISTER_CODES: readonly string[] = [
  'PHONE_INVALID',
  'NAME_INVALID',
  'PASSWORD_SHORT',
  'PASSWORD_LONG',
  'ROLE_INVALID',
];

function fail(code: AuthErrorCode) {
  return { error: code };
}

function isRegisterCode(value: unknown): value is AuthErrorCode {
  return typeof value === 'string' && REGISTER_CODES.includes(value);
}

const phone = z
  .string(fail('PHONE_INVALID'))
  .refine(isText, fail('PHONE_INVALID'))
  .transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (normalized === null) {
      ctx.addIssue({ code: 'custom', message: 'PHONE_INVALID' });
      return z.NEVER;
    }
    return normalized;
  });

const fullName = z
  .string(fail('NAME_INVALID'))
  .refine(isText, fail('NAME_INVALID'))
  .transform((value) => value.trim())
  .pipe(z.string().min(2, fail('NAME_INVALID')).max(80, fail('NAME_INVALID')));

const password = z
  .string(fail('PASSWORD_SHORT'))
  .refine(isText, fail('PASSWORD_SHORT'))
  .refine((value) => Array.from(value).length >= MIN_PASSWORD_CHARS, fail('PASSWORD_SHORT'))
  .refine((value) => Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES, fail('PASSWORD_LONG'));

const role = z.enum(['CUSTOMER', 'MASTER'], fail('ROLE_INVALID'));

const registerSchema = z.object({ phone, fullName, password, role });

export type RegisterInput = z.infer<typeof registerSchema>;

export function parseRegister(body: unknown): RegisterInput {
  const result = registerSchema.safeParse(body ?? {});
  if (!result.success) {
    const code = result.error.issues[0]?.message;
    throw authError(isRegisterCode(code) ? code : 'PHONE_INVALID');
  }
  return result.data;
}

export type LoginInput = { phone: string | null; password: string | null };

export function parseLogin(body: unknown): LoginInput {
  const raw = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  return {
    phone: isText(raw.phone) ? normalizePhone(raw.phone) : null,
    password: isText(raw.password) ? raw.password : null,
  };
}

export type DeleteAccountInput = { password: string | null };

export function parseDeleteAccount(body: unknown): DeleteAccountInput {
  const raw = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  return { password: isText(raw.password) ? raw.password : null };
}
