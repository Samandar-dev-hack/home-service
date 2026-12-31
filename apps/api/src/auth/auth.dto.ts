import { z } from 'zod';
import { asRecord, isText } from '../common/parse';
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

const role = z.enum(['CUSTOMER', 'MASTER'], fail('ROLE_INVALID')).optional();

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

export function parsePhone(value: unknown): string {
  const result = phone.safeParse(value);
  if (!result.success) throw authError('PHONE_INVALID');
  return result.data;
}

export function parseFullName(value: unknown): string {
  const result = fullName.safeParse(value);
  if (!result.success) throw authError('NAME_INVALID');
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

export type ChangePasswordInput = { currentPassword: string | null; newPassword: string };

export function parseChangePassword(body: unknown): ChangePasswordInput {
  const raw = asRecord(body);
  const result = password.safeParse(raw.newPassword);
  if (!result.success) {
    throw authError(result.error.issues[0]?.message === 'PASSWORD_LONG' ? 'PASSWORD_LONG' : 'PASSWORD_SHORT');
  }
  return {
    currentPassword: isText(raw.currentPassword) ? raw.currentPassword : null,
    newPassword: result.data,
  };
}

export type DeleteAccountInput = { password: string | null };

export function parseDeleteAccount(body: unknown): DeleteAccountInput {
  const raw = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  return { password: isText(raw.password) ? raw.password : null };
}

export type ResetPasswordInput = { token: string | null; password: string };

export function parseResetPassword(body: unknown): ResetPasswordInput {
  const raw = asRecord(body);
  const result = password.safeParse(raw.password);
  if (!result.success) {
    throw authError(result.error.issues[0]?.message === 'PASSWORD_LONG' ? 'PASSWORD_LONG' : 'PASSWORD_SHORT');
  }
  return { token: isText(raw.token) ? raw.token : null, password: result.data };
}
