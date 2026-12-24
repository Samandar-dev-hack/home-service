import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SessionUser } from '../auth/session-user';
import { OrderChat, OrderChatService } from '../chat/order-chat.service';
import { parseId } from '../common/parse';
import { WorkPhotosService } from '../master/work-photos.service';
import { OrderCareService } from './order-care.service';
import { OrderPhotosService } from './order-photos.service';
import { parseOrder } from './order.dto';
import { OrderDetail, OrderSummary } from './order.view';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(AuthGuard, RolesGuard)
@Roles('CUSTOMER')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly photos: OrderPhotosService,
    private readonly workPhotos: WorkPhotosService,
    private readonly care: OrderCareService,
    private readonly chat: OrderChatService,
  ) {}

  @Post()
  async create(@CurrentUser() user: SessionUser, @Body() body: unknown, @Res() res: Response): Promise<void> {
    const { created, order } = await this.orders.create(user.id, parseOrder(body, new Date()));
    res.status(created ? 201 : 200).json({ order });
  }

  @Get()
  async list(@CurrentUser() user: SessionUser): Promise<{ orders: OrderSummary[] }> {
    return { orders: await this.orders.list(user.id) };
  }

  @Get(':id')
  async detail(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<{ order: OrderDetail }> {
    return { order: await this.orders.detail(user.id, parseId(id)) };
  }

  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: OrderDetail }> {
    return { order: await this.orders.cancel(user.id, parseId(id), body) };
  }

  @Post(':id/confirm')
  @HttpCode(200)
  async confirm(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: OrderDetail }> {
    return { order: await this.orders.confirm(user.id, parseId(id), body) };
  }

  @Post(':id/review')
  async review(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: OrderDetail }> {
    return { order: await this.care.review(user.id, parseId(id), body) };
  }

  @Post(':id/complaint')
  async complain(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: OrderDetail }> {
    return { order: await this.care.complain(user.id, parseId(id), body) };
  }

  @Post(':id/warranty')
  async warranty(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: OrderDetail }> {
    return { order: await this.care.callWarranty(user.id, parseId(id), body) };
  }

  @Get(':id/messages')
  messages(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<OrderChat> {
    return this.chat.read({ side: 'customer', userId: user.id }, parseId(id));
  }

  @Post(':id/messages')
  @HttpCode(200)
  sendMessage(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<OrderChat> {
    return this.chat.send({ side: 'customer', userId: user.id }, parseId(id), body);
  }

  @Get(':id/work-photos/:photoId')
  @Header('Cache-Control', 'private, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  async workPhoto(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Param('photoId') photoId: string,
  ): Promise<StreamableFile> {
    const { mime, data } = await this.workPhotos.read({ customerId: user.id }, parseId(id), parseId(photoId));
    return new StreamableFile(data, { type: mime });
  }

  @Post(':id/photos')
  async addPhoto(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<{ photo: { id: number } }> {
    return { photo: await this.photos.add(user.id, parseId(id), req.body) };
  }

  @Get(':id/photos/:photoId')
  @Roles('CUSTOMER', 'MASTER')
  @Header('Cache-Control', 'private, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  async photo(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Param('photoId') photoId: string,
  ): Promise<StreamableFile> {
    const { mime, data } = await this.photos.read(user, parseId(id), parseId(photoId));
    return new StreamableFile(data, { type: mime });
  }
}
