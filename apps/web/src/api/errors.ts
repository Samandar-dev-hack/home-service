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
  'HOME_INVALID',
  'APPLICATION_CLOSED',
  'APPLICATION_INCOMPLETE',
  'RELEASE_REASON_REQUIRED',
  'MATERIALS_INVALID',
  'MASTER_NOT_ELIGIBLE',
  'PRICE_INVALID',
  'QUOTE_INVALID',
  'WORK_PHOTO_LIMIT',
  'REVIEW_INVALID',
  'REVIEW_NOT_ALLOWED',
  'REVIEW_EXISTS',
  'COMPLAINT_INVALID',
  'COMPLAINT_NOT_ALLOWED',
  'COMPLAINT_EXISTS',
  'WARRANTY_INVALID',
  'WARRANTY_NOT_ALLOWED',
  'WARRANTY_EXISTS',
  'ACCOUNT_HAS_ACTIVE_ORDERS',
  'ACCOUNT_SUSPENDED',
  'PASSWORD_WRONG',
  'PASSWORD_SAME',
  'RESET_INVALID',
  'PASSWORD_CHANGE_REQUIRED',
  'CHECKS_REQUIRED',
  'MASTER_SUSPENDED',
  'MASTER_NOT_ACTIVE',
  'MASTER_NOT_SUSPENDED',
  'REASON_INVALID',
  'PAID_AMOUNT_INVALID',
  'SUBSCRIPTION_REQUIRED',
  'MASTER_SUBSCRIPTION_REQUIRED',
  'SUBSCRIPTION_AMOUNT_INVALID',
  'MESSAGE_INVALID',
  'CHAT_CLOSED',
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
