import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SessionUser } from '../auth/session-user';
import { OrderChat, OrderChatService } from '../chat/order-chat.service';
import { parseId } from '../common/parse';
import { subscriptionEnabled } from '../master/subscription';
import { MasterDocumentsService } from '../master/master-documents.service';
import { parseSuspendReason } from '../master/master.dto';
import { WorkPhotosService } from '../master/work-photos.service';
import { AdminMasterDetail, AdminMasterView } from '../master/master.view';
import { PrismaService } from '../prisma/prisma.service';
import { AdminComplaint, AdminComplaintsService, parseComplaintFilter } from './admin-complaints.service';
import { AdminMastersService, parseMasterStatus } from './admin-masters.service';
import { AdminOrdersService, Candidate, OrderCounts } from './admin-orders.service';
import { AdminOrderDetail, AdminOrderSummary, waitCutoff } from './admin-orders.view';
import { AdminPaymentsService, SubscriptionPayments } from './admin-payments.service';
import { AdminService, AdminServicesService } from './admin-services.service';
import { AdminUser, AdminUsersService, UserCounts } from './admin-users.service';
import {
  parseMasterId,
  parseMasterPatch,
  parseNewMaster,
  parseOrderGroup,
  parseOrderStatus,
  parsePrice,
  parseSubscriptionAmount,
  parseUserQuery,
  parseUserRole,
  parseWaiting,
  requireChecks,
} from './admin.dto';

export type AdminOverview = {
  customers: number;
  masters: number;
  pendingMasters: number;
  newOrders: number;
  waitingOrders: number;
  openComplaints: number;
  activeSubscriptions: number;
  subscriptionEnabled: boolean;
};

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly masters: AdminMastersService,
    private readonly documents: MasterDocumentsService,
    private readonly orders: AdminOrdersService,
    private readonly services: AdminServicesService,
    private readonly users: AdminUsersService,
    private readonly workPhotos: WorkPhotosService,
    private readonly complaints: AdminComplaintsService,
    private readonly payments: AdminPaymentsService,
    private readonly chat: OrderChatService,
  ) {}

  @Get('overview')
  async overview(): Promise<AdminOverview> {
    const cutoff = waitCutoff(new Date());
    const now = new Date();
    const [
      customers,
      masters,
      pendingMasters,
      newOrders,
      waitingOrders,
      openComplaints,
      activeSubscriptions,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: 'CUSTOMER' } }),
      this.prisma.user.count({ where: { role: 'MASTER' } }),
      this.prisma.masterProfile.count({ where: { status: 'PENDING' } }),
      this.prisma.order.count({ where: { status: 'NEW' } }),
      this.prisma.order.count({ where: { status: 'NEW', createdAt: { lt: cutoff } } }),
      this.prisma.complaint.count({ where: { resolvedAt: null } }),
      this.prisma.masterProfile.count({ where: { subscribedUntil: { gt: now }, user: { role: 'MASTER' } } }),
    ]);
    return {
      customers,
      masters,
      pendingMasters,
      newOrders,
      waitingOrders,
      openComplaints,
      activeSubscriptions,
      subscriptionEnabled: subscriptionEnabled(),
    };
  }

  @Get('complaints')
  async listComplaints(@Query('status') status: unknown): Promise<{ complaints: AdminComplaint[] }> {
    return { complaints: await this.complaints.list(parseComplaintFilter(status)) };
  }

  @Post('complaints/:id/resolve')
  @HttpCode(200)
  async resolveComplaint(@Param('id') id: string): Promise<{ complaint: AdminComplaint }> {
    return { complaint: await this.complaints.resolve(parseId(id)) };
  }

  @Get('payments')
  listPayments(): Promise<SubscriptionPayments> {
    return this.payments.list();
  }

  @Get('orders')
  async listOrders(
    @Query('status') status: unknown,
    @Query('waiting') waiting: unknown,
    @Query('group') group: unknown,
  ): Promise<{ orders: AdminOrderSummary[]; counts: OrderCounts }> {
    const chosen = parseOrderGroup(group);
    const orders =
      chosen === null
        ? this.orders.list(parseOrderStatus(status), parseWaiting(waiting))
        : this.orders.listGroup(chosen);
    const [list, counts] = await Promise.all([orders, this.orders.counts()]);
    return { orders: list, counts };
  }

  @Get('orders/:id')
  async order(@Param('id') id: string): Promise<{ order: AdminOrderDetail }> {
    return { order: await this.orders.detail(parseId(id)) };
  }

  @Get('orders/:id/work-photos/:photoId')
  @Header('Cache-Control', 'private, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  async workPhoto(@Param('id') id: string, @Param('photoId') photoId: string): Promise<StreamableFile> {
    const { mime, data } = await this.workPhotos.read({}, parseId(id), parseId(photoId));
    return new StreamableFile(data, { type: mime });
  }

  @Get('orders/:id/messages')
  messages(@Param('id') id: string): Promise<OrderChat> {
    return this.chat.read(null, parseId(id));
  }

  @Get('orders/:id/candidates')
  async candidates(@Param('id') id: string): Promise<{ masters: Candidate[] }> {
    return { masters: await this.orders.candidates(parseId(id)) };
  }

  @Post('orders/:id/assign')
  @HttpCode(200)
  async assign(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: AdminOrderDetail }> {
    const orderId = parseId(id);
    return { order: await this.orders.assign(user.id, orderId, parseMasterId(body)) };
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  async cancel(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ): Promise<{ order: AdminOrderDetail }> {
    return { order: await this.orders.cancel(user.id, parseId(id), body) };
  }

  @Get('services')
  async listServices(): Promise<{ services: AdminService[] }> {
    return { services: await this.services.list() };
  }

  @Patch('services/:key')
  async updateService(@Param('key') key: string, @Body() body: unknown): Promise<{ service: AdminService }> {
    return { service: await this.services.update(key, parsePrice(body)) };
  }

  @Get('users')
  async listUsers(
    @Query('q') q: unknown,
    @Query('role') role: unknown,
  ): Promise<{ users: AdminUser[]; counts: UserCounts }> {
    const query = parseUserQuery(q);
    const [users, counts] = await Promise.all([
      this.users.list(query, parseUserRole(role)),
      this.users.counts(query),
    ]);
    return { users, counts };
  }

  @Post('users/:id/password')
  @HttpCode(200)
  async resetPassword(@Param('id') id: string): Promise<{ password: string }> {
    return { password: await this.users.resetPassword(parseId(id)) };
  }

  @Get('masters')
  async listMasters(
    @Query('status') status: unknown,
    @Query('q') q: unknown,
  ): Promise<{ masters: AdminMasterView[] }> {
    return { masters: await this.masters.list(parseMasterStatus(status), parseUserQuery(q)) };
  }

  @Post('masters')
  createMaster(@Body() body: unknown): Promise<{ master: AdminMasterView; password: string }> {
    return this.masters.create(parseNewMaster(body));
  }

  @Get('masters/:userId')
  async master(@Param('userId') userId: string): Promise<{ master: AdminMasterDetail }> {
    return { master: await this.masters.detail(parseId(userId)) };
  }

  @Post('masters/:userId/subscription')
  @HttpCode(200)
  async extendSubscription(
    @CurrentUser() user: SessionUser,
    @Param('userId') userId: string,
    @Body() body: unknown,
  ): Promise<{ master: AdminMasterDetail }> {
    const id = parseId(userId);
    return { master: await this.masters.extendSubscription(user.id, id, parseSubscriptionAmount(body)) };
  }

  @Patch('masters/:userId')
  async updateMaster(
    @Param('userId') userId: string,
    @Body() body: unknown,
  ): Promise<{ master: AdminMasterView }> {
    return { master: await this.masters.update(parseId(userId), parseMasterPatch(body)) };
  }

  @Post('masters/:userId/approve')
  @HttpCode(200)
  async approve(
    @Param('userId') userId: string,
    @Body() body: unknown,
  ): Promise<{ master: AdminMasterView }> {
    const id = parseId(userId);
    requireChecks(body);
    return { master: await this.masters.approve(id) };
  }

  @Post('masters/:userId/reject')
  @HttpCode(200)
  async reject(@Param('userId') userId: string): Promise<{ master: AdminMasterView }> {
    return { master: await this.masters.reject(parseId(userId)) };
  }

  @Post('masters/:userId/suspend')
  @HttpCode(200)
  async suspend(
    @Param('userId') userId: string,
    @Body() body: unknown,
  ): Promise<{ master: AdminMasterView }> {
    const id = parseId(userId);
    return { master: await this.masters.suspend(id, parseSuspendReason(body)) };
  }

  @Post('masters/:userId/resume')
  @HttpCode(200)
  async resume(@Param('userId') userId: string): Promise<{ master: AdminMasterView }> {
    return { master: await this.masters.resume(parseId(userId)) };
  }

  @Get('masters/:userId/documents/:documentId')
  @Header('Cache-Control', 'private, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  async document(
    @Param('userId') userId: string,
    @Param('documentId') documentId: string,
  ): Promise<StreamableFile> {
    const { mime, data } = await this.documents.read(parseId(userId), parseId(documentId));
    return new StreamableFile(data, { type: mime });
  }
}
