import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  parseChangePassword,
  parseDeleteAccount,
  parseLogin,
  parseRegister,
  parseResetPassword,
} from './auth.dto';
import { AuthGuard, PasswordChangeExempt, SESSION_COOKIE } from './auth.guard';
import { AuthService, Session } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { SessionUser } from './session-user';
import { AuthThrottlerGuard } from './throttle.guard';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  };
}

function openSession(res: Response, { user, token }: Session): { user: SessionUser } {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: WEEK_MS });
  return { user };
}

@Controller('auth')
@PasswordChangeExempt()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @UseGuards(AuthThrottlerGuard)
  async register(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SessionUser }> {
    return openSession(res, await this.auth.register(parseRegister(body)));
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(AuthThrottlerGuard)
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SessionUser }> {
    return openSession(res, await this.auth.login(parseLogin(body)));
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(req.cookies?.[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Post('change-password')
  @HttpCode(200)
  @UseGuards(AuthThrottlerGuard, AuthGuard)
  async changePassword(
    @CurrentUser() user: SessionUser,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SessionUser }> {
    return openSession(res, await this.auth.changePassword(user.id, parseChangePassword(body)));
  }

  @Post('reset-password')
  @HttpCode(200)
  @UseGuards(AuthThrottlerGuard)
  async resetPassword(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: SessionUser }> {
    return openSession(res, await this.auth.resetPassword(parseResetPassword(body)));
  }

  @Post('delete-account')
  @HttpCode(204)
  @UseGuards(AuthThrottlerGuard, AuthGuard)
  async deleteAccount(
    @CurrentUser() user: SessionUser,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.deleteAccount(user.id, parseDeleteAccount(body));
    res.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: SessionUser): { user: SessionUser } {
    return { user };
  }
}
