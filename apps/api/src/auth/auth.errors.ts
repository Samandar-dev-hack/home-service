import { HttpException } from '@nestjs/common';

const ERRORS = {
  PHONE_INVALID: { status: 400, message: "Telefon raqam noto'g'ri. Namuna: +998 90 123 45 67" },
  NAME_INVALID: { status: 400, message: 'Ismingizni kiriting' },
  PASSWORD_SHORT: { status: 400, message: "Parol kamida 8 ta belgidan iborat bo'lsin" },
  PASSWORD_LONG: { status: 400, message: 'Parol juda uzun' },
  ROLE_INVALID: { status: 400, message: "Rol noto'g'ri" },
  PHONE_TAKEN: { status: 409, message: "Bu raqam ro'yxatdan o'tgan" },
  BAD_CREDENTIALS: { status: 401, message: "Telefon yoki parol noto'g'ri" },
  ACCOUNT_SUSPENDED: {
    status: 403,
    message: "Hisobingiz vaqtincha to'xtatilgan. Qo'llab-quvvatlashga murojaat qiling",
  },
  PASSWORD_WRONG: { status: 400, message: "Joriy parol noto'g'ri" },
  PASSWORD_SAME: { status: 400, message: 'Yangi parol eskisidan farq qilsin' },
  PASSWORD_CHANGE_REQUIRED: { status: 403, message: "Avval yangi parol o'rnating" },
  UNAUTHENTICATED: { status: 401, message: 'Avval tizimga kiring' },
  FORBIDDEN: { status: 403, message: "Bu sahifaga ruxsatingiz yo'q" },
  TOO_MANY_ATTEMPTS: { status: 429, message: "Juda ko'p urinish. Bir daqiqadan keyin qayta urinib ko'ring" },
  RESET_INVALID: {
    status: 400,
    message: "Havola eskirgan yoki ishlatilgan. Telegram botdan yangi havola oling",
  },
  ACCOUNT_HAS_ACTIVE_ORDERS: { status: 409, message: 'Avval faol buyurtmalarni yakunlang yoki bekor qiling' },
} as const;

export type AuthErrorCode = keyof typeof ERRORS;

export function authError(code: AuthErrorCode): HttpException {
  const { status, message } = ERRORS[code];
  return new HttpException({ code, message }, status);
}
