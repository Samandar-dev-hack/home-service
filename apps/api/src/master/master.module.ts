import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RolesGuard } from '../auth/roles.guard';
import { photoBody } from '../orders/photo-body';
import { MasterDocumentsService } from './master-documents.service';
import { MasterEarningsService } from './master-earnings.service';
import { MasterOrdersService } from './master-orders.service';
import { MasterProfileService } from './master-profile.service';
import { MasterController } from './master.controller';
import { WorkPhotosService } from './work-photos.service';

@Module({
  imports: [AuthModule],
  controllers: [MasterController],
  providers: [
    MasterProfileService,
    MasterDocumentsService,
    MasterOrdersService,
    MasterEarningsService,
    WorkPhotosService,
    RolesGuard,
  ],
  exports: [MasterDocumentsService, WorkPhotosService],
})
export class MasterModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(photoBody)
      .forRoutes(
        { path: 'master/documents', method: RequestMethod.POST },
        { path: 'master/orders/:id/photos', method: RequestMethod.POST },
      );
  }
}
