import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { NotificationsModule } from '../notifications/notifications.module';
import { ContactsService } from './contacts.service';
import { ConversationsService } from './conversations.service';
import { MessagingController } from './messaging.controller';
import { MessagingGateway } from './messaging.gateway';
import { MessagingService } from './messaging.service';

/**
 * V3-B — Messaging module (Socket.IO + REST).
 *
 * PrismaService global via @Global PrismaModule.
 * JwtModule registered locally so the gateway can verify access tokens on
 * the WebSocket handshake without depending on AuthModule's instance (which
 * is not exported).
 */
@Module({
  imports: [
    NotificationsModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.accessSecret'),
      }),
    }),
  ],
  controllers: [MessagingController],
  providers: [MessagingService, ConversationsService, ContactsService, MessagingGateway],
})
export class MessagingModule {}
