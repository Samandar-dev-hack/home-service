import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SessionUser } from '../auth/session-user';
import { parseId } from '../common/parse';
import { MasterDocumentsService } from './master-documents.service';
import { Earnings, MasterEarningsService } from './master-earnings.service';
import { MasterOrdersService } from './master-orders.service';
import { MasterProfileService } from './master-profile.service';
import { parseLocation, parseProfile } from './master.dto';
import { AvailableOrder, MasterOrder, MasterOrderSummary, MasterProfileView } from './master.view';
import { WorkPhotosService } from './work-photos.service';

@Controller('master')
@UseGuards(AuthGuard, RolesGuard)
@Roles('MASTER')
export class MasterController {
  constructor(
    private readonly profiles: MasterProfileService,
    private readonly documents: MasterDocumentsService,
    private readonly orders: MasterOrdersService,
    private readonly workPhotos: WorkPhotosService,
    private readonly earnings: MasterEarningsService,
  ) {}

  @Get('profile')
  async profile(@CurrentUser() user: SessionUser): Promise<{ profile: MasterProfileView }> {
    return { profile: await this.profiles.get(user.id) };
  }

  @Put('profile')
  async updateProfile(
    @CurrentUser() user: SessionUser,
    @Body() body: unknown,
  ): Promise<{ profile: MasterProfileView }> {
    return { profile: await this.profiles.update(user.id, parseProfile(body)) };
  }

  @Post('documents')
  async addDocument(
    @CurrentUser() user: SessionUser,
    @Req() req: Request,
  ): Promise<{ document: { id: number } }> {
    return { document: await this.documents.add(user.id, req.body) };
  }

  @Delete('documents/:id')
  @HttpCode(204)
  async removeDocument(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<void> {
    await this.documents.remove(user.id, parseId(id));
  }

  @Get('earnings')
  async listEarnings(@CurrentUser() user: SessionUser): Promise<Earnings> {
    return this.earnings.list(user.id);
  }

  @Get('orders/available')
  async available(
    @CurrentUser() user: SessionUser,
    @Query('lat') lat: unknown,
    @Query('lon') lon: unknown,
  ): Promise<{ orders: AvailableOrder[] }> {
    return { orders: await this.orders.available(user.id, parseLocation(lat, lon)) };
  }

  @Get('orders')
  async list(@CurrentUser() user: SessionUser): Promise<{ orders: MasterOrderSummary[] }> {
    return { orders: await this.orders.list(user.id) };
  }

  @Get('orders/:id')
  async detail(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<{ order: MasterOrder }> {
    return { order: await this.orders.detail(user.id, parseId(id)) };
  }

  @Post('orders/:id/take')
  @HttpCode(200)
  async take(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<{ order: MasterOrder }> {
    return { order: await this.orders.take(user.id, parseId(id)) };
  }

  @Post('orders/:id/accept')
  @HttpCode(200)
  async accept(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<{ order: MasterOrder }> {
    return { order: await this.orders.accept(user.id, parseId(id)) };
  }

  @Post('orders/:id/decline')
  @HttpCode(204)
  async decline(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<void> {
    await this.orders.decline(user.id, parseId(id), body);
  }

  @Post('orders/:id/on-the-way')
  @HttpCode(200)
  async onTheWay(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: MasterOrder }> {
    return { order: await this.orders.onTheWay(user.id, parseId(id), body) };
  }

  @Post('orders/:id/quote')
  @HttpCode(200)
  async quote(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: MasterOrder }> {
    return { order: await this.orders.quote(user.id, parseId(id), body) };
  }

  @Post('orders/:id/photos')
  async addWorkPhoto(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<{ photo: { id: number } }> {
    return { photo: await this.workPhotos.add(user.id, parseId(id), req.body) };
  }

  @Get('orders/:id/photos/:photoId')
  @Header('Cache-Control', 'private, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  async workPhoto(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Param('photoId') photoId: string,
  ): Promise<StreamableFile> {
    const { mime, data } = await this.workPhotos.read({ masterId: user.id }, parseId(id), parseId(photoId));
    return new StreamableFile(data, { type: mime });
  }

  @Post('orders/:id/start')
  @HttpCode(200)
  async start(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<{ order: MasterOrder }> {
    return { order: await this.orders.start(user.id, parseId(id)) };
  }

  @Post('orders/:id/finish')
  @HttpCode(200)
  async finish(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: MasterOrder }> {
    return { order: await this.orders.finish(user.id, parseId(id), body) };
  }

  @Post('orders/:id/release')
  @HttpCode(204)
  async release(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<void> {
    await this.orders.release(user.id, parseId(id), body);
  }
}
