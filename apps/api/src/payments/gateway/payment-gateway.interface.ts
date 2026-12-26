/**
 * GTM — Payment gateway port. Adapters: ClicToPayGateway (real), MockGateway (tests/preprod),
 * DisabledGateway (not set up): `chooseGateway` picks one.
 * Amounts are passed in the smallest currency unit (TND = millimes → Decimal × 1000).
 */
export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface CreatePaymentParams {
  /** Unique merchant-side order id (idempotency). */
  orderNumber: string;
  amountMillimes: number;
  /** ISO 4217 numeric, e.g. '788' for TND. */
  currency: string;
  /** Where the browser comes back, paid or not: the page asks what happened. */
  returnUrl: string;
  language?: string;
  description?: string;
}

export interface CreatePaymentResult {
  /** ClicToPay orderId (mdOrder). */
  gatewayOrderId: string;
  /** Hosted payment page URL to redirect the customer to. */
  redirectUrl: string;
}

export interface GatewayStatus {
  /** ClicToPay OrderStatus: 2 = paid. */
  orderStatus: number;
  raw: unknown;
}

export interface PaymentGateway {
  createPayment(params: CreatePaymentParams): Promise<CreatePaymentResult>;
  getStatus(gatewayOrderId: string): Promise<GatewayStatus>;
}

/** OrderStatus value meaning "paid with success" (ClicToPay). */
export const ORDER_STATUS_PAID = 2;
/** The bank refused the card. The same order can still be paid with another one. */
export const ORDER_STATUS_REFUSED = 6;
