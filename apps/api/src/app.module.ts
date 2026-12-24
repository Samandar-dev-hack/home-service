import { Module } from '@nestjs/common';
import { AddressesModule } from './addresses/addresses.module';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { GeoModule } from './geo/geo.module';
import { HealthController } from './health.controller';
import { MasterModule } from './master/master.module';
import { OrdersModule } from './orders/orders.module';
import { PrismaModule } from './prisma/prisma.module';
import { TelegramModule } from './telegram/telegram.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AdminModule,
    CatalogModule,
    AddressesModule,
    OrdersModule,
    GeoModule,
    MasterModule,
    TelegramModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
