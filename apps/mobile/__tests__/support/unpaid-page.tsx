/** The unpaid instalments of a school on the phone, opened by its director. */
import ManageUnpaidScreen from '@/app/(app)/manage/unpaid';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { DIRECTION, openFor, type Routes } from './in-language';

export const UNPAID = 'GET /api/billing/unpaid';
export const INVOICE = 'POST /api/billing/unpaid/invoice';
export const REMIND = 'POST /api/billing/unpaid/remind';

export const instalment = (installmentId: string, studentName: string, rest: object = {}) => ({
  installmentId,
  studentId: installmentId,
  studentName,
  studentLeft: false,
  className: 'CE1 A',
  schoolYear: '2026-2027',
  feeName: 'Scolarité',
  label: 'Novembre',
  dueDate: '2026-11-05T00:00:00.000Z',
  amount: 80,
  installmentAmount: 80,
  overdue: true,
  invoiceId: null,
  ...rest,
});

export const LINA = instalment('u1', 'Lina Ben Ali');
export const ADAM = instalment('u2', 'Adam Trabelsi', { amount: 30, invoiceId: 'invoice-2' });

export const IN_ARABIC = {
  className: 'القسم الأول',
  feeName: 'الدراسة',
  label: 'القسط الثاني',
};
export const ARABIC_ROUTES: Routes = {
  [UNPAID]: () =>
    json(200, [
      instalment('u1', 'لينا', IN_ARABIC),
      instalment('u2', 'آدم', { ...IN_ARABIC, amount: 30, studentLeft: true }),
    ]),
};

export const open = (routes: Routes = {}) =>
  openFor({ language: 'fr', user: DIRECTION }, <ManageUnpaidScreen />, {
    [UNPAID]: () => json(200, [LINA, ADAM]),
    ...routes,
  });

export const openInArabic = (routes: Routes = {}, user = DIRECTION) =>
  openFor({ language: 'ar', user }, <ManageUnpaidScreen />, { ...ARABIC_ROUTES, ...routes });

export function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

/** A route that keeps what it is sent. */
export function listening(answer: () => Response) {
  const sent: unknown[] = [];
  const route = ({ body }: { body: unknown }) => {
    sent.push(body);
    return answer();
  };
  return { sent, route };
}

interface ToRemind {
  sent: number;
  withoutPhone?: number;
  /** The pupils whose parents nothing gets to. */
  outOfReach?: { id: string; name: string }[];
  withoutParent?: { id: string; name: string }[];
  skipped?: object;
}

export const reminders = ({ skipped, ...rest }: ToRemind) =>
  json(200, {
    withoutPhone: 0,
    outOfReach: [],
    withoutParent: [],
    skipped: { notDue: 0, recentlyReminded: 0, left: 0, ...skipped },
    ...rest,
  });

export const REFUSED = () => json(409, { code: 'ANY', message: 'La raison du refus.' });

/** The space before the currency does not break: any space will do here. */
export const plain = (text: string) => text.replace(/\s/g, ' ');

/** The boxes to tick, the one for all of them first. */
export const boxes = (screen: Screen) =>
  screen.allByRole('checkbox').map(({ props }) => ({
    name: props.accessibilityLabel as string,
    isTicked: (props.accessibilityState as { checked: boolean }).checked,
  }));
export const ticked = (screen: Screen) => boxes(screen).map(({ isTicked }) => isTicked);
export const tick = (screen: Screen, name: string) =>
  screen.press(boxes(screen).find((box) => box.name.startsWith(name))!.name, 'checkbox');
export const buttons = (screen: Screen) =>
  screen.allByRole('button').map(({ props }) => props.accessibilityLabel as string | undefined);
