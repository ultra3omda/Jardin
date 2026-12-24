/** The unpaid instalments of the school. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ManageUnpaidScreen from '@/app/(app)/manage/unpaid';
import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { TEACHER } from '@/lib/test-utils/sessions';
import {
  DIRECTION,
  RETRY_IN_ARABIC,
  backToFrench,
  openFor,
  outOfReach,
  withNothing,
  type Routes,
} from './support/in-language';

const instalment = (id: string, studentName: string, overdue: boolean) => ({
  installmentId: id,
  studentId: id,
  studentName,
  feeName: 'الدراسة',
  label: 'القسط الثاني',
  dueDate: '2027-01-15T00:00:00.000Z',
  amount: 80.5,
  overdue,
});

const REFUSED = () => json(409, { code: 'ANY', message: 'سبب الرفض.' });

const ROUTES: Routes = {
  'GET /api/billing/unpaid': () =>
    json(200, [instalment('u1', 'لينا', true), instalment('u2', 'آدم', false)]),
};

const openIn = (language: string, routes: Routes = {}, user = DIRECTION) =>
  openFor({ language, user }, <ManageUnpaidScreen />, { ...ROUTES, ...routes });

function expectArabic(screen: Screen, ...texts: string[]) {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

afterEach(backToFrench);

describe('the page of the unpaid instalments in Arabic', () => {
  it('is written in Arabic', async () => {
    expectArabic(await openIn('ar'));
  });

  it('says that there is nothing yet', async () => {
    const screen = await openIn('ar', withNothing(ROUTES));

    expectArabic(screen, 'لا توجد مبالغ غير مدفوعة');
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openIn('ar', outOfReach(ROUTES));

    expectArabic(screen, 'تعذّر تحميل المبالغ غير المدفوعة.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });
});

/** A route that keeps what it is sent. */
function listening(answer: () => Response) {
  const sent: unknown[] = [];
  const route = ({ body }: { body: unknown }) => {
    sent.push(body);
    return answer();
  };
  return { sent, route };
}

describe('the unpaid instalments', () => {
  const boxes = (screen: Screen) =>
    screen.allByRole('checkbox').map(({ props }) => ({
      name: props.accessibilityLabel as string,
      isTicked: (props.accessibilityState as { checked: boolean }).checked,
    }));

  it('are reminded of together, and the reminders are counted', async () => {
    const { sent, route } = listening(() => json(200, { sent: 2 }));
    const screen = await openIn('ar', {
      'POST /api/billing/unpaid/remind': route,
    });
    const [late, soon] = boxes(screen);
    expect([late?.isTicked, soon?.isTicked]).toEqual([false, false]);
    expect(late?.name).toMatch(/^لينا، الدراسة، القسط الثاني، .*، متأخر$/);
    expect(soon?.name).not.toContain('متأخر');

    await screen.press(late!.name, 'checkbox');
    expect(boxes(screen).map(({ isTicked }) => isTicked)).toEqual([true, false]);
    expect(screen.allByRole('button', 'إرسال تذكير واحد')).toHaveLength(1);
    await screen.press(soon!.name, 'checkbox');
    await screen.press('إرسال تذكيرين');

    expect(sent).toEqual([{ installmentIds: ['u1', 'u2'] }]);
    expectArabic(screen, 'أُرسل تذكيران');
  });

  it('say why no reminder was sent', async () => {
    const screen = await openIn('ar', {
      'POST /api/billing/unpaid/remind': REFUSED,
    });

    await screen.press(boxes(screen)[0]!.name, 'checkbox');
    await screen.press('إرسال تذكير واحد');

    expectArabic(screen, 'سبب الرفض.');
  });

  it('are for the direction only', async () => {
    const screen = await openIn('ar', {}, TEACHER);

    expectArabic(screen, 'الإدارة وحدها يمكنها عرض المبالغ غير المدفوعة.');
  });
});
