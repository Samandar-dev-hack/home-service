import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { AddressesModule } from '../addresses/addresses.module';
import { AuthModule } from '../auth/auth.module';
import { ChatModule } from '../chat/chat.module';
import { RolesGuard } from '../auth/roles.guard';
import { MasterModule } from '../master/master.module';
import { TelegramModule } from '../telegram/telegram.module';
import { OrderCareService } from './order-care.service';
import { OrderPhotosService } from './order-photos.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { photoBody } from './photo-body';

@Module({
  imports: [AuthModule, AddressesModule, MasterModule, ChatModule, TelegramModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderPhotosService, OrderCareService, RolesGuard],
})
export class OrdersModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(photoBody).forRoutes({ path: 'orders/:id/photos', method: RequestMethod.POST });
  }
}
