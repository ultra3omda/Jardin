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

type Answer = Record<string, unknown>;

/** What the bank says went wrong, for the log. Its two services do not write it alike. */
const reasonIn = (json: Answer): string =>
  `${json.errorCode ?? json.ErrorCode ?? ''} ${json.errorMessage ?? json.ErrorMessage ?? ''}`;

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
      throw new Error(`ClicToPay register failed: ${reasonIn(json)}`);
    }
    if (!json.orderId || !json.formUrl) {
      throw new Error('ClicToPay register returned no orderId/formUrl');
    }
    return { gatewayOrderId: String(json.orderId), redirectUrl: String(json.formUrl) };
  }

  async getStatus(gatewayOrderId: string): Promise<GatewayStatus> {
    const json = await this.post('/getOrderStatus.do', this.signed({ orderId: gatewayOrderId }));
    // OrderStatus is the authoritative field (authCode is deprecated). An answer without
    // it says that the bank could not look, not that the order is unpaid.
    const said = String(json.OrderStatus ?? json.orderStatus ?? '');
    if (!/^\d+$/.test(said)) {
      throw new Error(`ClicToPay getOrderStatus gave no status: ${reasonIn(json)}`);
    }
    return { orderStatus: Number(said), raw: json };
  }

  private signed(fields: Record<string, string>): URLSearchParams {
    const { userName, password } = this.settings;
    return new URLSearchParams({ userName, password, ...fields });
  }

  private async post(path: string, body: URLSearchParams): Promise<Answer> {
    const res = await fetch(`${this.settings.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: outsideServiceLimit(),
    });
    if (!res.ok) {
      throw new Error(`ClicToPay ${path} HTTP ${res.status}`);
    }
    const answer: unknown = await res.json().catch((error: unknown) => {
      throw new Error(`ClicToPay ${path} gave no JSON: ${String(error)}`);
    });
    if (typeof answer !== 'object' || answer === null) {
      throw new Error(`ClicToPay ${path} gave no JSON object`);
    }
    return answer as Answer;
  }
}
