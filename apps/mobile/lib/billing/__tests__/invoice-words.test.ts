import i18n from '@/lib/i18n';

import { invoiceName, numberOf } from '../invoice-words';

const INVOICE = { number: '2026-000123', studentName: 'لينا بن علي', title: 'معلوم أكتوبر' };
/** Invisible characters that give the number a direction of its own. */
const HELD_TOGETHER = '\u20682026-000123\u2069';

afterEach(() => i18n.changeLanguage('fr'));

it('writes the number of an invoice as it is', () => {
  expect(numberOf(INVOICE)).toBe('2026-000123');
});

it('keeps the two halves of the number in order in an Arabic sentence', async () => {
  await i18n.changeLanguage('ar');

  expect(numberOf(INVOICE)).toBe(HELD_TOGETHER);
  expect(invoiceName(INVOICE)).toContain(HELD_TOGETHER);
});
