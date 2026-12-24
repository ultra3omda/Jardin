import { Module } from '@nestjs/common';

import { MailPacer } from './delivery/mail-pacer';
import { NoticeDeliveryService } from './delivery/notice-delivery.service';
import { NotificationFanoutService } from './notification-fanout.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

/**
 * V8 — Notifications module.
 *
 * PrismaService is available globally via @Global PrismaModule — no local import needed.
 * ResendService (EmailModule) and ExpoPushService (PushModule) are also global.
 *
 * The other modules (messages, grades, attendance, invoices…) tell people what
 * happens in them through NotificationFanoutService, and what concerns a whole
 * school through NoticeDeliveryService.
 */
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationFanoutService, NoticeDeliveryService, MailPacer],
  exports: [NotificationFanoutService, NoticeDeliveryService],
})
export class NotificationsModule {}
