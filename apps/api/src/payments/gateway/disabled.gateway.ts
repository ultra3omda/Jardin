import { ServiceUnavailableException } from '@nestjs/common';

import type { PaymentGateway } from './payment-gateway.interface';

/** Stands where the bank should be until it is set up: every payment is refused. */
export class DisabledGateway implements PaymentGateway {
  createPayment(): Promise<never> {
    return this.refuse();
  }

  getStatus(): Promise<never> {
    return this.refuse();
  }

  private refuse(): Promise<never> {
    return Promise.reject(
      new ServiceUnavailableException({
        code: 'PAYMENTS_NOT_CONFIGURED',
        message: "Le paiement en ligne n'est pas encore ouvert. Contactez le support de Klasso.",
      }),
    );
  }
}
