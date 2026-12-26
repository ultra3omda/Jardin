import { sumOutstanding } from '../outstanding';

it('adds what is left to pay, not what the invoices amount to', () => {
  // 900 with 600.100 paid, one not paid at all, one settled.
  const invoices = [{ balance: 299.9 }, { balance: 0.1 }, { balance: 0 }];

  expect(sumOutstanding(invoices)).toBe(300);
});

it('is nothing for a family without an invoice', () => {
  expect(sumOutstanding([])).toBe(0);
});
