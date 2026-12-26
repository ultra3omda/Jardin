import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { linesOf } from './invoice-response';

const amount = new Prisma.Decimal('120.5');
const cantine = { id: 'invoice', title: 'Cantine de janvier', amount };

describe('What an invoice bills', () => {
  it('is its lines', () => {
    const meals = { id: 'line', invoiceId: 'invoice', label: 'Repas', quantity: 2 };
    const items = [{ ...meals, unitPrice: new Prisma.Decimal('60.25'), amount }];

    expect(linesOf({ ...cantine, items })).toBe(items);
  });

  it('is its title, for its amount, when it was kept without any line', () => {
    expect(linesOf({ ...cantine, items: [] })).toMatchObject([
      { label: 'Cantine de janvier', quantity: 1, unitPrice: amount, amount },
    ]);
  });
});
