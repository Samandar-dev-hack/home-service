import { Module } from '@nestjs/common';
import { TelegramModule } from '../telegram/telegram.module';
import { OrderChatService } from './order-chat.service';

@Module({
  imports: [TelegramModule],
  providers: [OrderChatService],
  exports: [OrderChatService],
})
export class ChatModule {}
