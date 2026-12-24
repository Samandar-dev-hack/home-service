const DEFAULT_APP_URL = 'http://localhost:5190';

export type TelegramConfig = {
  token: string;
  botUsername: string;
  webhookSecret: string;
  polling: boolean;
};

function trimmed(name: string): string {
  return (process.env[name] ?? '').trim();
}

function origin(raw: string): string {
  return raw.replace(/\/+$/, '');
}

export function telegramConfig(): TelegramConfig | null {
  const token = trimmed('TELEGRAM_BOT_TOKEN');
  const botUsername = trimmed('TELEGRAM_BOT_USERNAME').replace(/^@/, '');
  if (token === '' || botUsername === '') return null;
  return {
    token,
    botUsername,
    webhookSecret: trimmed('TELEGRAM_WEBHOOK_SECRET'),
    polling: trimmed('TELEGRAM_POLLING') === '1',
  };
}

export function appUrl(): string {
  return origin(trimmed('APP_URL') || DEFAULT_APP_URL);
}

export function panelUrl(): string {
  return origin(trimmed('PANEL_URL')) || appUrl();
}
