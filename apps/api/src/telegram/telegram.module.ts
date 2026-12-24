import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrderNoticesService } from './order-notices.service';
import { TelegramController } from './telegram.controller';
import { TelegramService } from './telegram.service';

@Module({
  imports: [AuthModule],
  controllers: [TelegramController],
  providers: [TelegramService, OrderNoticesService],
  exports: [TelegramService, OrderNoticesService],
})
export class TelegramModule {}
