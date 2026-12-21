import type { Dictionary } from '../i18n';
import { ApiError } from './client';

export const errorCodes = [
  'NETWORK',
  'PHONE_INVALID',
  'NAME_INVALID',
  'PASSWORD_SHORT',
  'PASSWORD_LONG',
  'ROLE_INVALID',
  'PHONE_TAKEN',
  'BAD_CREDENTIALS',
  'UNAUTHENTICATED',
  'TOO_MANY_ATTEMPTS',
  'FORBIDDEN',
  'NOT_FOUND',
  'INTERNAL',
  'BAD_REQUEST',
  'PAYLOAD_TOO_LARGE',
  'SERVICE_INVALID',
  'DESCRIPTION_LONG',
  'DISTRICT_INVALID',
  'ADDRESS_INVALID',
  'HOUSE_REQUIRED',
  'ADDRESS_LIMIT',
  'TIME_INVALID',
  'ORDER_CANNOT_CANCEL',
  'CANCEL_REASON_REQUIRED',
  'PHOTO_INVALID',
  'PHOTO_LIMIT',
  'PHOTO_LOCKED',
  'GEO_UNAVAILABLE',
  'MASTER_NOT_APPROVED',
  'ORDER_TAKEN',
  'MASTER_BUSY',
  'ORDER_WRONG_STATUS',
  'CATEGORY_INVALID',
  'DISTRICTS_INVALID',
  'ETA_INVALID',
  'RELEASE_REASON_REQUIRED',
  'MATERIALS_INVALID',
  'MASTER_NOT_ELIGIBLE',
  'PRICE_INVALID',
  'QUOTE_INVALID',
  'QUOTE_NOT_ALLOWED',
  'QUOTE_REQUIRED',
  'WORK_PHOTO_LIMIT',
  'QUOTE_NOT_PENDING',
  'REVIEW_INVALID',
  'REVIEW_NOT_ALLOWED',
  'REVIEW_EXISTS',
  'COMPLAINT_INVALID',
  'COMPLAINT_NOT_ALLOWED',
  'COMPLAINT_EXISTS',
  'WARRANTY_INVALID',
  'WARRANTY_NOT_ALLOWED',
  'WARRANTY_EXISTS',
  'FEE_NOT_APPLICABLE',
  'ACCOUNT_HAS_ACTIVE_ORDERS',
  'ACCOUNT_HAS_UNPAID_FEES',
  'ACCOUNT_SUSPENDED',
  'PASSWORD_WRONG',
  'PASSWORD_SAME',
  'PASSWORD_CHANGE_REQUIRED',
  'CHECKS_REQUIRED',
  'MASTER_SUSPENDED',
  'MASTER_NOT_ACTIVE',
  'MASTER_NOT_SUSPENDED',
  'REASON_INVALID',
  'DEBT_LIMIT_REACHED',
  'MASTER_DEBT_LIMIT',
  'PAID_AMOUNT_INVALID',
] as const satisfies readonly (keyof Dictionary['errors'])[];

export type ErrorCode = (typeof errorCodes)[number];

function isErrorCode(code: string): code is ErrorCode {
  return (errorCodes as readonly string[]).includes(code);
}

export function errorText(error: unknown, t: Dictionary): string {
  if (!(error instanceof ApiError)) {
    return t.errors.unknown;
  }
  if (isErrorCode(error.code)) {
    return t.errors[error.code];
  }
  return error.message || t.errors.unknown;
}
