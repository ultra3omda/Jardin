import { randomUUID } from 'node:crypto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ClicToPayGateway } from './clictopay.gateway';

const SETTINGS = { baseUrl: 'https://bank.test/rest', userName: 'school', password: randomUUID() };
const ORDER = {
  orderNumber: 'SUB1',
  amountMillimes: 1_500_250,
  currency: '788',
  returnUrl: 'https://klasso.test/fr/billing/subscription?order=SUB1',
  description: 'Abonnement Pro',
};

const gateway = new ClicToPayGateway(SETTINGS);

/** The bank, as it answers the next request. */
const bankAnswers = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

const sentBy = (fetched: ReturnType<typeof bankAnswers>) => {
  const [url, request] = fetched.mock.calls[0]!;
  return { url, request, fields: new URLSearchParams(String(request?.body)) };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Asking the bank for a payment', () => {
  it('sends the amount in millimes, in dinars', async () => {
    const fetched = bankAnswers({ orderId: 'bank-1', formUrl: 'https://bank.test/pay' });

    expect(await gateway.createPayment(ORDER)).toEqual({
      gatewayOrderId: 'bank-1',
      redirectUrl: 'https://bank.test/pay',
    });

    const { url, fields } = sentBy(fetched);
    expect(url).toBe('https://bank.test/rest/register.do');
    expect(Object.fromEntries(fields)).toMatchObject({
      userName: SETTINGS.userName,
      password: SETTINGS.password,
      orderNumber: 'SUB1',
      amount: '1500250',
      currency: '788',
      returnUrl: ORDER.returnUrl,
    });
  });

  it.each([
    ['refuses the order', { errorCode: '1', errorMessage: 'Order number is duplicated' }, 200],
    ['fails', {}, 500],
    ['gives no page to pay on', { errorCode: 0, orderId: 'bank-1' }, 200],
  ])('fails when the bank %s', async (_, body, status) => {
    bankAnswers(body, status);
    await expect(gateway.createPayment(ORDER)).rejects.toThrow('ClicToPay');
  });

  it('does not wait for ever for a bank that says nothing', async () => {
    const fetched = bankAnswers({ OrderStatus: 2 });
    await gateway.getStatus('bank-1');
    expect(sentBy(fetched).request?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe('Asking the bank whether an order was paid', () => {
  it.each([
    [{ OrderStatus: 2 }, 2],
    [{ OrderStatus: '6' }, 6],
    [{ orderStatus: 0 }, 0],
  ])('reads %j as %i', async (body, orderStatus) => {
    const fetched = bankAnswers(body);
    expect((await gateway.getStatus('bank-1')).orderStatus).toBe(orderStatus);
    expect(sentBy(fetched).fields.get('orderId')).toBe('bank-1');
  });

  // Neither paid nor refused: whoever asked has to ask again.
  it.each([
    [{ ErrorCode: '7', ErrorMessage: 'System error' }],
    [{ errorCode: '6', errorMessage: 'Unregistered OrderId' }],
    [{ OrderStatus: null }],
    [{ OrderStatus: '' }],
    [{ OrderStatus: 'paid' }],
    [{}],
    [null],
    ['ok'],
  ])('takes %j for no answer', async (body) => {
    bankAnswers(body);
    await expect(gateway.getStatus('bank-1')).rejects.toThrow('ClicToPay');
  });

  it('takes a page for no answer', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html>Maintenance</html>'));
    await expect(gateway.getStatus('bank-1')).rejects.toThrow('ClicToPay');
  });
});
