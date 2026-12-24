import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RolesGuard } from '../auth/roles.guard';
import { ChatModule } from '../chat/chat.module';
import { MasterModule } from '../master/master.module';
import { TelegramModule } from '../telegram/telegram.module';
import { AdminComplaintsService } from './admin-complaints.service';
import { AdminMastersService } from './admin-masters.service';
import { AdminOrdersService } from './admin-orders.service';
import { AdminPaymentsService } from './admin-payments.service';
import { AdminServicesService } from './admin-services.service';
import { AdminUsersService } from './admin-users.service';
import { AdminController } from './admin.controller';

@Module({
  imports: [AuthModule, MasterModule, ChatModule, TelegramModule],
  controllers: [AdminController],
  providers: [
    AdminMastersService,
    AdminOrdersService,
    AdminServicesService,
    AdminUsersService,
    AdminComplaintsService,
    AdminPaymentsService,
    RolesGuard,
  ],
})
export class AdminModule {}
