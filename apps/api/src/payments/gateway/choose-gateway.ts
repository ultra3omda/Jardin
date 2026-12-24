import { Logger } from '@nestjs/common';

import { ClicToPayGateway, type ClicToPaySettings } from './clictopay.gateway';
import { DisabledGateway } from './disabled.gateway';
import { MockGateway } from './mock.gateway';
import type { PaymentGateway } from './payment-gateway.interface';

/**
 * Who takes the payments of the subscription. Without its settings a server
 * refuses them, and goes on with everything else. It pretends to take them only
 * when it was told to: anybody could then have a plan that nobody paid.
 */
export function chooseGateway(
  { baseUrl, userName, password }: Partial<ClicToPaySettings>,
  mayPretend: boolean,
): PaymentGateway {
  const logger = new Logger('PaymentsModule');
  if (baseUrl && userName && password) {
    logger.log('Payments go through ClicToPay');
    return new ClicToPayGateway({ baseUrl, userName, password });
  }
  if (userName || password) {
    logger.error('Payments are off: ClicToPay needs its address, its user and its password');
    return new DisabledGateway();
  }
  if (mayPretend) {
    logger.warn('Payments are pretended: ALLOW_MOCK_PAYMENTS is set');
    return new MockGateway();
  }
  logger.log('Payments are off: ClicToPay is not set up');
  return new DisabledGateway();
}
