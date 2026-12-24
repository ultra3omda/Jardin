import { ORDER_STATUS_PAID } from './payment-gateway.interface';
import type {
  CreatePaymentParams,
  CreatePaymentResult,
  GatewayStatus,
  PaymentGateway,
} from './payment-gateway.interface';

/** What tells a pretended payment from one that brought money: the revenue leaves these out. */
export const MOCK_ORDER_PREFIX = 'mock_';

/**
 * Pretends to be the bank, for tests and preprod: no page to pay on, the browser
 * comes straight back, and every order is paid.
 */
export class MockGateway implements PaymentGateway {
  createPayment({ orderNumber, returnUrl }: CreatePaymentParams): Promise<CreatePaymentResult> {
    const redirectUrl = new URL(returnUrl);
    redirectUrl.searchParams.set('mock', '1');
    return Promise.resolve({
      gatewayOrderId: `${MOCK_ORDER_PREFIX}${orderNumber}`,
      redirectUrl: redirectUrl.toString(),
    });
  }

  getStatus(gatewayOrderId: string): Promise<GatewayStatus> {
    return Promise.resolve({ orderStatus: ORDER_STATUS_PAID, raw: { mock: true, gatewayOrderId } });
  }
}
