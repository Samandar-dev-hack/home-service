import { HttpException } from '@nestjs/common';

const ERRORS = {
  TELEGRAM_DISABLED: { status: 404, message: "Telegram xabarlari hozircha o'chiq" },
  WEBHOOK_FORBIDDEN: { status: 403, message: "Bu so'rovga ruxsat yo'q" },
} as const;

export type TelegramErrorCode = keyof typeof ERRORS;

export function telegramError(code: TelegramErrorCode): HttpException {
  const { status, message } = ERRORS[code];
  return new HttpException({ code, message }, status);
}
