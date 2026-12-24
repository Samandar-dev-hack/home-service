import { Body, Controller, Delete, Get, Headers, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionUser } from '../auth/session-user';
import { telegramError } from './telegram.errors';
import { TelegramService, TelegramStatus } from './telegram.service';

@Controller('telegram')
export class TelegramController {
  constructor(private readonly telegram: TelegramService) {}

  @Get()
  @UseGuards(AuthGuard)
  status(@CurrentUser() user: SessionUser): Promise<TelegramStatus> {
    return this.telegram.status(user.id);
  }

  @Post('link')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  link(@CurrentUser() user: SessionUser): Promise<{ url: string }> {
    return this.telegram.createLink(user.id);
  }

  @Delete('link')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async unlink(@CurrentUser() user: SessionUser): Promise<void> {
    await this.telegram.unlink(user.id);
  }

  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Headers('x-telegram-bot-api-secret-token') secret: unknown,
    @Body() body: unknown,
  ): Promise<{ ok: true }> {
    if (!this.telegram.acceptsSecret(secret)) throw telegramError('WEBHOOK_FORBIDDEN');
    await this.telegram.handleUpdate(body);
    return { ok: true };
  }
}
