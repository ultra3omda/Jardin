import { randomUUID } from 'node:crypto';

import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { chooseGateway } from './choose-gateway';
import { ClicToPayGateway } from './clictopay.gateway';
import { MockGateway } from './mock.gateway';

const BANK = { baseUrl: 'https://bank.test/rest', userName: 'school', password: randomUUID() };
const NO_BANK = { baseUrl: undefined, userName: undefined, password: undefined };

describe('The gateway that takes the payments of the subscription', () => {
  it('is the bank once its three settings are there, whatever else is allowed', () => {
    expect(chooseGateway(BANK, false)).toBeInstanceOf(ClicToPayGateway);
    expect(chooseGateway(BANK, true)).toBeInstanceOf(ClicToPayGateway);
  });

  it('is the pretend one only when it was asked for', () => {
    expect(chooseGateway(NO_BANK, true)).toBeInstanceOf(MockGateway);
    expect(chooseGateway(NO_BANK, false)).not.toBeInstanceOf(MockGateway);
  });

  it.each([
    ['nothing is set', NO_BANK, false],
    ['the password is missing', { ...BANK, password: undefined }, false],
    ['the address is missing', { ...BANK, baseUrl: undefined }, false],
    // Half set up is a server meant for real payments: it must not pretend.
    ['the password is missing on a server that may pretend', { ...BANK, password: '' }, true],
  ])('refuses every payment when %s', async (_, bank, mayPretend) => {
    const gateway = chooseGateway(bank, mayPretend);

    for (const asked of [
      gateway.createPayment({
        orderNumber: 'SUB1',
        amountMillimes: 1,
        currency: '788',
        returnUrl: 'https://klasso.test',
      }),
      gateway.getStatus('mock_SUB1'),
    ]) {
      const refusal: unknown = await asked.catch((error: unknown) => error);
      expect(refusal).toBeInstanceOf(ServiceUnavailableException);
      expect((refusal as ServiceUnavailableException).getResponse()).toMatchObject({
        code: 'PAYMENTS_NOT_CONFIGURED',
      });
    }
  });
});
