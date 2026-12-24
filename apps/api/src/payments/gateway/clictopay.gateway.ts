import { outsideServiceLimit } from '../../common/http/time-limit';
import type {
  CreatePaymentParams,
  CreatePaymentResult,
  GatewayStatus,
  PaymentGateway,
} from './payment-gateway.interface';

export interface ClicToPaySettings {
  baseUrl: string;
  userName: string;
  password: string;
}

/**
 * ClicToPay (Monétique Tunisie) REST adapter.
 * See docs/payments/clictopay-integration.md. Auth via userName/password on
 * each request (no token). Amounts in millimes (TND), currency 788.
 */
export class ClicToPayGateway implements PaymentGateway {
  constructor(private readonly settings: ClicToPaySettings) {}

  async createPayment(params: CreatePaymentParams): Promise<CreatePaymentResult> {
    const body = this.signed({
      orderNumber: params.orderNumber,
      amount: String(params.amountMillimes),
      currency: params.currency,
      returnUrl: params.returnUrl,
    });
    if (params.language) body.set('language', params.language);
    if (params.description) body.set('description', params.description);

    const json = await this.post('/register.do', body);
    if (json.errorCode && Number(json.errorCode) !== 0) {
      throw new Error(`ClicToPay register failed: ${json.errorCode} ${json.errorMessage ?? ''}`);
    }
    if (!json.orderId || !json.formUrl) {
      throw new Error('ClicToPay register returned no orderId/formUrl');
    }
    return { gatewayOrderId: String(json.orderId), redirectUrl: String(json.formUrl) };
  }

  async getStatus(gatewayOrderId: string): Promise<GatewayStatus> {
    const json = await this.post('/getOrderStatus.do', this.signed({ orderId: gatewayOrderId }));
    // OrderStatus is the authoritative field (authCode is deprecated).
    const orderStatus = Number(json.OrderStatus ?? json.orderStatus ?? -1);
    return { orderStatus, raw: json };
  }

  private signed(fields: Record<string, string>): URLSearchParams {
    const { userName, password } = this.settings;
    return new URLSearchParams({ userName, password, ...fields });
  }

  private async post(path: string, body: URLSearchParams): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.settings.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: outsideServiceLimit(),
    });
    if (!res.ok) {
      throw new Error(`ClicToPay ${path} HTTP ${res.status}`);
    }
    return (await res.json()) as Record<string, unknown>;
  }
}
