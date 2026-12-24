import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AppConfig } from '../common/config/configuration';
import { chooseGateway } from './gateway/choose-gateway';
import { PAYMENT_GATEWAY } from './gateway/payment-gateway.interface';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { SubscriptionsService } from './subscriptions.service';

/** GTM — What a school pays to Klasso, through the gateway that `chooseGateway` picks. */
@Module({
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    SubscriptionsService,
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) =>
        chooseGateway(
          config.get('clicToPay', { infer: true }),
          config.get('allowMockPayments', { infer: true }),
        ),
    },
  ],
})
export class PaymentsModule {}
