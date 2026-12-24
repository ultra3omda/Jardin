/** The invoices of the school on the phone, opened by its director with the answers of the API. */
import { formatMoney } from '@ecole-saas/shared';

import ManageFinanceScreen from '@/app/(app)/manage/finance';
import { json, type ApiCall } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { DIRECTION, listOf, openFor, type Routes } from './in-language';
import { invoiceOf, partPaid } from './invoices';

export const LIST = 'GET /api/billing/invoices';
export const STATS = 'GET /api/billing/stats';
export const READ = 'GET /api/billing/invoices/i1';

/** 23:30 UTC on 14 January: it is already the 15th at the school. */
export const NOW = Date.UTC(2027, 0, 14, 23, 30);

/** An amount as it is written in French, with its narrow spaces. */
export const inFrench = (amount: number) => formatMoney(amount, 'TND', 'fr');
export const inArabic = (amount: number) => formatMoney(amount, 'TND', 'ar');

export const ROUTES: Routes = {
  [STATS]: () =>
    json(200, { totalBilled: 450.5, totalPaid: 150, totalPending: 200.5, totalOverdue: 100 }),
  [LIST]: () => listOf(partPaid('i1', { isOverdue: true }), invoiceOf('i2')),
  [READ]: () => json(200, partPaid('i1', { isOverdue: true })),
  'GET /api/students/directory': () => listOf(),
};

export const openIn = (language: string, routes: Routes = {}) =>
  openFor({ language, user: DIRECTION }, <ManageFinanceScreen />, { ...ROUTES, ...routes });

/** A route that keeps the calls it receives. */
export function listening(answer: (nth: number) => Response | Promise<Response>) {
  const calls: ApiCall[] = [];
  const route = (call: ApiCall) => {
    calls.push(call);
    return answer(calls.length);
  };
  return { calls, bodies: () => calls.map(({ body }) => body), route };
}

export function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}
