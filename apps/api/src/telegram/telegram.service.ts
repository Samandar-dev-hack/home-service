import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { issueResetToken, RESET_PATH } from '../auth/password-reset';
import { normalizePhone } from '../auth/phone';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramConfig, appUrl, panelUrl, telegramConfig } from './telegram.config';
import { telegramError } from './telegram.errors';
import { BOT_TEXTS } from './telegram.texts';

const API_ORIGIN = 'https://api.telegram.org';
const LINK_TTL_MS = 15 * 60 * 1000;
const SEND_TIMEOUT_MS = 10_000;
const POLL_TIMEOUT_S = 25;
const POLL_RETRY_MS = 5_000;
const FORBIDDEN = 403;

export type TelegramStatus = { enabled: boolean; botUsername: string | null; linked: boolean };

export const RESET_START = 'reset';

type IncomingMessage = { chatId: string; text: string; contact: { phone: string; own: boolean } | null };

type ReplyMarkup =
  | { keyboard: { text: string; request_contact: true }[][]; resize_keyboard: true; one_time_keyboard: true }
  | { remove_keyboard: true };

const REMOVE_KEYBOARD: ReplyMarkup = { remove_keyboard: true };

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function incomingContact(message: Record<string, unknown>): IncomingMessage['contact'] {
  const contact = record(message.contact);
  if (!contact || typeof contact.phone_number !== 'string') return null;
  const from = record(message.from);
  const own = typeof from?.id === 'number' && contact.user_id === from.id;
  return { phone: contact.phone_number, own };
}

function incomingMessage(update: unknown): IncomingMessage | null {
  const message = record(record(update)?.message);
  const chat = record(message?.chat);
  if (!message || !chat || chat.type !== 'private') return null;
  if (typeof chat.id !== 'number' || !Number.isSafeInteger(chat.id)) return null;
  const contact = incomingContact(message);
  const text = typeof message.text === 'string' ? message.text.trim() : '';
  if (!contact && text === '') return null;
  return { chatId: String(chat.id), text, contact };
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

function failure(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : 'unknown';
}

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private readonly pending = new Set<Promise<void>>();
  private polling: AbortController | null = null;

  constructor(private readonly prisma: PrismaService) {}

  get enabled(): boolean {
    return telegramConfig() !== null;
  }

  onModuleInit(): void {
    const config = telegramConfig();
    if (!config?.polling) return;
    this.polling = new AbortController();
    void this.poll(config, this.polling.signal);
  }

  onModuleDestroy(): void {
    this.polling?.abort();
    this.polling = null;
  }

  async status(userId: number): Promise<TelegramStatus> {
    const config = telegramConfig();
    if (!config) return { enabled: false, botUsername: null, linked: false };
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { telegramChatId: true },
    });
    return { enabled: true, botUsername: config.botUsername, linked: user.telegramChatId !== null };
  }

  async createLink(userId: number): Promise<{ url: string }> {
    const config = this.required();
    const code = randomBytes(18).toString('base64url');
    await this.prisma.$transaction([
      this.prisma.telegramLink.deleteMany({ where: { userId } }),
      this.prisma.telegramLink.create({
        data: { code, userId, expiresAt: new Date(Date.now() + LINK_TTL_MS) },
      }),
    ]);
    return { url: `https://t.me/${config.botUsername}?start=${code}` };
  }

  async unlink(userId: number): Promise<void> {
    this.required();
    await this.prisma.$transaction([
      this.prisma.telegramLink.deleteMany({ where: { userId } }),
      this.prisma.user.update({ where: { id: userId }, data: { telegramChatId: null } }),
    ]);
  }

  acceptsSecret(header: unknown): boolean {
    const config = telegramConfig();
    if (!config || config.webhookSecret === '' || typeof header !== 'string') return false;
    return timingSafeEqual(digest(header), digest(config.webhookSecret));
  }

  async handleUpdate(update: unknown): Promise<void> {
    const config = this.required();
    const message = incomingMessage(update);
    if (!message) return;
    if (message.contact) {
      await this.sendReset(config, message.chatId, message.contact);
      return;
    }
    const [command, argument] = message.text.split(/\s+/, 2);
    if (command === '/reset' || (command === '/start' && argument === RESET_START)) {
      this.reply(config, message.chatId, BOT_TEXTS.resetAsk, {
        keyboard: [[{ text: BOT_TEXTS.resetButton, request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true,
      });
      return;
    }
    if (command === '/start') {
      const linked = argument ? await this.link(argument, message.chatId) : false;
      this.reply(config, message.chatId, linked ? BOT_TEXTS.linked : BOT_TEXTS.stale);
      return;
    }
    if (command === '/stop') {
      await this.prisma.user.updateMany({
        where: { telegramChatId: message.chatId },
        data: { telegramChatId: null },
      });
      this.reply(config, message.chatId, BOT_TEXTS.stopped);
    }
  }

  background(task: () => Promise<void>): void {
    if (!this.enabled) return;
    const run = task()
      .catch((error: unknown) => this.logger.error(`Telegram xabari yuborilmadi: ${failure(error)}`))
      .finally(() => this.pending.delete(run));
    this.pending.add(run);
  }

  async idle(): Promise<void> {
    while (this.pending.size > 0) await Promise.all([...this.pending]);
  }

  async notify(userId: number, text: string): Promise<void> {
    const config = telegramConfig();
    if (!config) return;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true, deletedAt: true },
    });
    if (!user?.telegramChatId || user.deletedAt) return;
    const status = await this.send(config, user.telegramChatId, text);
    if (status === FORBIDDEN) {
      await this.prisma.user.updateMany({
        where: { id: userId, telegramChatId: user.telegramChatId },
        data: { telegramChatId: null },
      });
    }
  }

  private required(): TelegramConfig {
    const config = telegramConfig();
    if (!config) throw telegramError('TELEGRAM_DISABLED');
    return config;
  }

  private async link(code: string, chatId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const link = await tx.telegramLink.findUnique({ where: { code } });
      if (!link) return false;
      if (link.expiresAt.getTime() <= Date.now()) {
        await tx.telegramLink.delete({ where: { code } });
        return false;
      }
      await tx.telegramLink.deleteMany({ where: { userId: link.userId } });
      await tx.user.updateMany({
        where: { telegramChatId: chatId, id: { not: link.userId } },
        data: { telegramChatId: null },
      });
      await tx.user.update({ where: { id: link.userId }, data: { telegramChatId: chatId } });
      return true;
    });
  }

  private async sendReset(
    config: TelegramConfig,
    chatId: string,
    contact: NonNullable<IncomingMessage['contact']>,
  ): Promise<void> {
    if (!contact.own) {
      this.reply(config, chatId, BOT_TEXTS.resetNotOwn, REMOVE_KEYBOARD);
      return;
    }
    const digits = contact.phone.replace(/[^0-9]/g, '');
    const phone = normalizePhone(`+${digits}`);
    const user = phone
      ? await this.prisma.user.findFirst({
          where: { phone, deletedAt: null },
          select: { id: true, role: true },
        })
      : null;
    if (!user) {
      this.reply(config, chatId, BOT_TEXTS.resetNotFound, REMOVE_KEYBOARD);
      return;
    }
    const token = await issueResetToken(this.prisma, user.id);
    const origin = user.role === 'MASTER' ? panelUrl() : appUrl();
    this.reply(config, chatId, BOT_TEXTS.resetLink(`${origin}${RESET_PATH}/${token}`), REMOVE_KEYBOARD);
  }

  private reply(config: TelegramConfig, chatId: string, text: string, markup?: ReplyMarkup): void {
    this.background(async () => {
      await this.send(config, chatId, text, markup);
    });
  }

  private async send(
    config: TelegramConfig,
    chatId: string,
    text: string,
    markup?: ReplyMarkup,
  ): Promise<number> {
    const res = await fetch(`${API_ORIGIN}/bot${config.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        link_preview_options: { is_disabled: true },
        ...(markup ? { reply_markup: markup } : {}),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!res.ok) this.logger.warn(`Telegram sendMessage javobi: ${res.status}`);
    return res.status;
  }

  private async poll(config: TelegramConfig, signal: AbortSignal): Promise<void> {
    let offset = 0;
    while (!signal.aborted) {
      try {
        const res = await fetch(
          `${API_ORIGIN}/bot${config.token}/getUpdates?timeout=${POLL_TIMEOUT_S}&offset=${offset}`,
          { signal },
        );
        if (!res.ok) throw new Error(`getUpdates javobi: ${res.status}`);
        const body = record(await res.json());
        const updates = Array.isArray(body?.result) ? body.result : [];
        for (const update of updates) {
          const id = record(update)?.update_id;
          if (typeof id === 'number') offset = Math.max(offset, id + 1);
          await this.handleUpdate(update);
        }
      } catch (error) {
        if (signal.aborted) return;
        this.logger.warn(`Telegram polling xatosi: ${failure(error)}`);
        await new Promise((resolve) => setTimeout(resolve, POLL_RETRY_MS).unref());
      }
    }
  }
}
