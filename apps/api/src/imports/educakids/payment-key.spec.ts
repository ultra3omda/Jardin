import { describe, expect, it } from 'vitest';

import {
  isImportedPayment,
  legacyPaymentMethod,
  paymentPrint,
  paymentRef,
  readPaymentRef,
} from './payment-key';

const PAYMENT = {
  method: 'cash',
  pupilId: 'pupil-1',
  label: 'Scolarité February',
  day: '2026-02-11',
  millimes: 150_000,
} as const;

describe('paymentPrint', () => {
  it('is the same for the same payment, wherever it stands in the file', () => {
    expect(paymentPrint({ ...PAYMENT })).toBe(paymentPrint(PAYMENT));
    expect(paymentPrint({ ...PAYMENT, label: 'scolarite   FEBRUARY' })).toBe(paymentPrint(PAYMENT));
  });

  it('is the one of the invoice the first import wrote, read from its title', () => {
    expect(paymentPrint({ ...PAYMENT, label: 'Scolarité — February' })).toBe(paymentPrint(PAYMENT));
    expect(paymentPrint({ ...PAYMENT, label: 'Cantine — undefined' })).toBe(
      paymentPrint({ ...PAYMENT, label: 'Cantine ' }),
    );
  });

  it.each([
    { method: 'cheque' },
    { pupilId: 'pupil-2' },
    { label: 'Scolarité March' },
    { day: '2026-02-12' },
    { millimes: 150_500 },
  ] as const)('changes with %o', (change) => {
    expect(paymentPrint({ ...PAYMENT, ...change })).not.toBe(paymentPrint(PAYMENT));
  });

  it('says nothing of the payment', () => {
    expect(paymentPrint(PAYMENT)).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe('paymentRef', () => {
  it('can be read back', () => {
    const print = paymentPrint(PAYMENT);

    expect(readPaymentRef(paymentRef(print, 2))).toEqual({ print, rank: 2 });
  });

  it('is not the one of the first import, made of a line number', () => {
    expect(readPaymentRef('ek-pay-cash-12')).toBeNull();
    expect(legacyPaymentMethod('ek-pay-cash-12')).toBe('cash');
    expect(legacyPaymentMethod('ek-pay-cheque-0')).toBe('cheque');
    expect(legacyPaymentMethod(paymentRef(paymentPrint(PAYMENT), 1))).toBeNull();
  });

  it('marks an invoice as imported, whichever import wrote it', () => {
    expect(isImportedPayment('ek-pay-cash-12')).toBe(true);
    expect(isImportedPayment(paymentRef(paymentPrint(PAYMENT), 1))).toBe(true);
    expect(isImportedPayment('something-else')).toBe(false);
    expect(isImportedPayment(null)).toBe(false);
  });
});
