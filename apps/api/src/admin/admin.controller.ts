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
import { parseId } from '../common/parse';
import { MasterDocumentsService } from '../master/master-documents.service';
import { WorkPhotosService } from '../master/work-photos.service';
import { AdminMasterView } from '../master/master.view';
import { PrismaService } from '../prisma/prisma.service';
import { AdminComplaint, AdminComplaintsService, parseComplaintFilter } from './admin-complaints.service';
import { AdminMastersService, parseMasterStatus } from './admin-masters.service';
import { AdminOrdersService, Candidate } from './admin-orders.service';
import { AdminOrderDetail, AdminOrderSummary, waitCutoff } from './admin-orders.view';
import {
  AdminPaymentsService,
  FEE_WHERE,
  FeeMark,
  MasterPayments,
  parseUnpaid,
} from './admin-payments.service';
import { AdminService, AdminServicesService } from './admin-services.service';
import { AdminUser, AdminUsersService } from './admin-users.service';
import { parseMasterId, parseOrderStatus, parsePrice, parseUserQuery, parseWaiting } from './admin.dto';

export type AdminOverview = {
  customers: number;
  masters: number;
  pendingMasters: number;
  newOrders: number;
  waitingOrders: number;
  openComplaints: number;
  unpaidFees: number;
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
  ) {}

  @Get('overview')
  async overview(): Promise<AdminOverview> {
    const cutoff = waitCutoff(new Date());
    const [customers, masters, pendingMasters, newOrders, waitingOrders, openComplaints, fees] =
      await Promise.all([
        this.prisma.user.count({ where: { role: 'CUSTOMER' } }),
        this.prisma.user.count({ where: { role: 'MASTER' } }),
        this.prisma.masterProfile.count({ where: { status: 'PENDING' } }),
        this.prisma.order.count({ where: { status: 'NEW' } }),
        this.prisma.order.count({ where: { status: 'NEW', createdAt: { lt: cutoff } } }),
        this.prisma.complaint.count({ where: { resolvedAt: null } }),
        this.prisma.order.aggregate({
          where: { ...FEE_WHERE, feePaidAt: null },
          _sum: { platformFee: true },
        }),
      ]);
    const unpaidFees = fees._sum.platformFee ?? 0;
    return { customers, masters, pendingMasters, newOrders, waitingOrders, openComplaints, unpaidFees };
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
  async listPayments(@Query('unpaid') unpaid: unknown): Promise<{ masters: MasterPayments[] }> {
    return { masters: await this.payments.list(parseUnpaid(unpaid)) };
  }

  @Post('orders/:id/fee-paid')
  @HttpCode(200)
  async markFeePaid(@Param('id') id: string): Promise<{ order: FeeMark }> {
    return { order: await this.payments.markPaid(parseId(id)) };
  }

  @Get('orders')
  async listOrders(
    @Query('status') status: unknown,
    @Query('waiting') waiting: unknown,
  ): Promise<{ orders: AdminOrderSummary[] }> {
    return { orders: await this.orders.list(parseOrderStatus(status), parseWaiting(waiting)) };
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
  async listUsers(@Query('q') q: unknown): Promise<{ users: AdminUser[] }> {
    return { users: await this.users.list(parseUserQuery(q)) };
  }

  @Post('users/:id/password')
  @HttpCode(200)
  async resetPassword(@Param('id') id: string): Promise<{ password: string }> {
    return { password: await this.users.resetPassword(parseId(id)) };
  }

  @Get('masters')
  async listMasters(@Query('status') status: unknown): Promise<{ masters: AdminMasterView[] }> {
    return { masters: await this.masters.list(parseMasterStatus(status)) };
  }

  @Post('masters/:userId/approve')
  @HttpCode(200)
  async approve(@Param('userId') userId: string): Promise<{ master: AdminMasterView }> {
    return { master: await this.masters.decide(parseId(userId), 'APPROVED') };
  }

  @Post('masters/:userId/reject')
  @HttpCode(200)
  async reject(@Param('userId') userId: string): Promise<{ master: AdminMasterView }> {
    return { master: await this.masters.decide(parseId(userId), 'REJECTED') };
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
