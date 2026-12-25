import i18n from '@/lib/i18n';

import { detailsOf, headingOf, invoiceName, methodName, numberOf } from '../invoice-words';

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

it('says whom an invoice is for, then what it is for, the class and the number', () => {
  const invoice = { ...INVOICE, studentName: 'Lina Ben Ali', title: 'Octobre', className: 'CP A' };

  expect(headingOf(invoice)).toBe('Lina Ben Ali');
  expect(detailsOf(invoice)).toBe('Octobre, CP A, Facture 2026-000123');
  expect(invoiceName(invoice)).toBe('Lina Ben Ali, Facture 2026-000123');
});

it('says what an invoice is for when it is for no pupil, once', () => {
  const invoice = { ...INVOICE, studentName: null, title: 'Location de la salle', className: null };

  expect(headingOf(invoice)).toBe('Location de la salle');
  expect(detailsOf(invoice)).toBe('Facture 2026-000123');
  expect(invoiceName(invoice)).toBe('Location de la salle, Facture 2026-000123');
});

it('names an invoice that has no number by its title', () => {
  const invoice = { number: null, studentName: 'Lina Ben Ali', title: 'Octobre', className: null };

  expect(numberOf(invoice)).toBe('Octobre');
  expect(detailsOf(invoice)).toBe('Octobre');
  expect(invoiceName(invoice)).toBe('Lina Ben Ali, Octobre');
});

it('shows a method that is no longer offered as it was written', () => {
  expect(methodName('cheque')).toBe('Chèque');
  expect(methodName('mandat')).toBe('mandat');
});
