import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { TenantType } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { printedMethod, printedPayer, printedState } from './printed';

/** The words of the site, where the family reads the same invoice. */
const SCREENS = JSON.parse(
  readFileSync(join(__dirname, '../../../../web/messages/fr/invoices.json'), 'utf8'),
) as { status: Record<string, string>; methods: Record<string, string> };

describe('The words of the printed documents', () => {
  it.each(['PENDING', 'PARTIAL', 'PAID', 'CANCELLED'] as const)(
    'are those of the site for an invoice %s',
    (status) => {
      expect(printedState({ status, isOverdue: false })).toBe(SCREENS.status[status]);
    },
  );

  it('are those of the site for an invoice that is late', () => {
    expect(printedState({ status: 'PENDING', isOverdue: true })).toBe(SCREENS.status.OVERDUE);
  });

  it.each(PAYMENT_METHODS)('are those of the site for a payment by %s', (method) => {
    expect(printedMethod({ method })).toBe(SCREENS.methods[method]);
  });

  it.each([
    [TenantType.KINDERGARTEN, 'Groupe : Les Papillons'],
    [TenantType.PRIMARY_SCHOOL, 'Classe : Les Papillons'],
    [TenantType.MIXED, 'Classe : Les Papillons'],
  ])('say where a child is as people do in a school of the type %s', (schoolType, said) => {
    const student = {
      firstName: 'Lina',
      lastName: 'Ben Ali',
      class: { name: 'Les Papillons' },
      parentRelations: [],
    };
    expect(printedPayer({ student }, { schoolType })).toEqual({
      name: 'Lina Ben Ali',
      details: [said],
    });
  });
});
