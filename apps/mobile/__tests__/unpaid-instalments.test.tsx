/** What families owe and is late: what the direction sees of it, and does about it on a phone. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import ManageUnpaidScreen from '@/app/(app)/manage/unpaid';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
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

const UNPAID = 'GET /api/billing/unpaid';
const INVOICE = 'POST /api/billing/unpaid/invoice';
const REMIND = 'POST /api/billing/unpaid/remind';

const instalment = (installmentId: string, studentName: string, rest: object = {}) => ({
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

const LINA = instalment('u1', 'Lina Ben Ali');
const ADAM = instalment('u2', 'Adam Trabelsi', { amount: 30, invoiceId: 'invoice-2' });

const IN_ARABIC = {
  className: 'القسم الأول',
  feeName: 'الدراسة',
  label: 'القسط الثاني',
};
const ARABIC_ROUTES: Routes = {
  [UNPAID]: () =>
    json(200, [
      instalment('u1', 'لينا', IN_ARABIC),
      instalment('u2', 'آدم', { ...IN_ARABIC, amount: 30, studentLeft: true }),
    ]),
};

const open = (routes: Routes = {}) =>
  openFor({ language: 'fr', user: DIRECTION }, <ManageUnpaidScreen />, {
    [UNPAID]: () => json(200, [LINA, ADAM]),
    ...routes,
  });

const openInArabic = (routes: Routes = {}, user = DIRECTION) =>
  openFor({ language: 'ar', user }, <ManageUnpaidScreen />, { ...ARABIC_ROUTES, ...routes });

/** A route that keeps what it is sent. */
function listening(answer: () => Response) {
  const sent: unknown[] = [];
  const route = ({ body }: { body: unknown }) => {
    sent.push(body);
    return answer();
  };
  return { sent, route };
}

const reminders = (sent: number, withoutPhone = 0, skipped: object = {}, outOfReach = 0) =>
  json(200, {
    sent,
    withoutPhone,
    outOfReach,
    skipped: { notDue: 0, recentlyReminded: 0, withoutParent: 0, left: 0, ...skipped },
  });

const REFUSED = () => json(409, { code: 'ANY', message: 'La raison du refus.' });

/** The space before the currency does not break: any space will do here. */
const plain = (text: string) => text.replace(/\s/g, ' ');

/** The boxes to tick, the one for all of them first. */
const boxes = (screen: Screen) =>
  screen.allByRole('checkbox').map(({ props }) => ({
    name: props.accessibilityLabel as string,
    isTicked: (props.accessibilityState as { checked: boolean }).checked,
  }));
const ticked = (screen: Screen) => boxes(screen).map(({ isTicked }) => isTicked);
const tick = (screen: Screen, name: string) =>
  screen.press(boxes(screen).find((box) => box.name.startsWith(name))!.name, 'checkbox');
const buttons = (screen: Screen) =>
  screen.allByRole('button').map(({ props }) => props.accessibilityLabel as string | undefined);

beforeEach(() => visit('/manage/unpaid'));
afterEach(backToFrench);

describe('what families owe and is late', () => {
  it('says what is left to pay, for which class and which fee, and since when', async () => {
    const screen = await open();

    expect(screen.texts().map(plain)).toEqual(
      expect.arrayContaining([
        '2 échéances, 110,000 TND à encaisser',
        'Lina Ben Ali',
        'CE1 A, Scolarité, Novembre',
        '80,000 TND',
        'Échéance : 05/11/2026',
        '2026-2027',
        'Adam Trabelsi',
        '30,000 TND à payer sur 80,000 TND',
      ]),
    );
    expect(plain(boxes(screen)[2]!.name)).toBe(
      'Adam Trabelsi, CE1 A, Scolarité, Novembre, 30,000 TND à payer sur 80,000 TND, Échéance : 05/11/2026, 2026-2027',
    );
  });

  it('tells the same fee of two years apart', async () => {
    const lastYear = instalment('u0', 'Lina Ben Ali', { schoolYear: '2025-2026' });
    const screen = await open({ [UNPAID]: () => json(200, [lastYear, LINA]) });

    expect(screen.texts()).toEqual(expect.arrayContaining(['2025-2026', '2026-2027']));
  });

  it('says who has left the school, and does without a class', async () => {
    const gone = instalment('u3', 'Sami Gharbi', { studentLeft: true, className: null });
    const screen = await open({ [UNPAID]: () => json(200, [gone]) });

    expect(screen.texts()).toEqual(
      expect.arrayContaining(['Scolarité, Novembre', "A quitté l'établissement"]),
    );
    expect(boxes(screen)[1]?.name).toContain("A quitté l'établissement");
  });

  it('says that only the oldest are shown when there are more', async () => {
    const many = Array.from({ length: 1000 }, (_, i) => instalment(`u${i}`, `Élève ${i}`));
    const screen = await open({ [UNPAID]: () => json(200, many) });

    expect(screen.shows('Seules les 1000 échéances les plus anciennes sont affichées.')).toBe(true);
  });

  it('is not said of a school where nothing is late', async () => {
    const screen = await open({ [UNPAID]: () => json(200, []) });

    expect(screen.shows('Aucune échéance en retard')).toBe(true);
    // An invoice made by hand is late too, and is not in this list.
    expect(screen.shows('Les autres factures se suivent dans « Finances ».')).toBe(true);
    expect(boxes(screen)).toEqual([]);
  });

  it('is ticked all at once, or not at all', async () => {
    const screen = await open();
    expect(ticked(screen)).toEqual([false, false, false]);

    await tick(screen, 'Lina');
    expect(ticked(screen)).toEqual([false, true, false]);
    await tick(screen, 'Tout sélectionner');
    expect(ticked(screen)).toEqual([true, true, true]);
    await tick(screen, 'Tout sélectionner');
    expect(ticked(screen)).toEqual([false, false, false]);
    expect(buttons(screen)).not.toContain('Relancer les parents');
  });
});

describe('reminding the parents', () => {
  it('asks first, then says to how many families it is writing', async () => {
    const { sent, route } = listening(() => reminders(2));
    const screen = await open({ [REMIND]: route });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Relancer les parents');
    expect(screen.shows('Relancer les parents de 2 enfants ?')).toBe(true);
    expect(screen.shows('Chaque parent reçoit un seul message par enfant')).toBe(true);
    expect(sent).toEqual([]);

    await screen.pressInDialog('Relancer');
    expect(sent).toEqual([{ installmentIds: ['u1', 'u2'] }]);
    expect(screen.byRole('alert')).toBeTruthy();
    expect(screen.shows("Rappels en cours d'envoi aux parents de 2 enfants.")).toBe(true);
    expect(ticked(screen)).toEqual([false, false, false]);
  });

  it('leaves on an invoice what it speaks of, ready to be paid', async () => {
    let invoiceId: string | null = null;
    const screen = await open({
      [UNPAID]: () => json(200, [{ ...LINA, invoiceId }]),
      [REMIND]: () => {
        invoiceId = 'invoice-1';
        return reminders(1);
      },
    });

    await tick(screen, 'Lina');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');
    await tick(screen, 'Lina');

    expect(buttons(screen)).not.toContain('Facturer');
    expect(buttons(screen)).toContain('Encaisser un paiement');
    expect(screen.shows("Rappel en cours d'envoi")).toBe(false);
  });

  it('counts a child once, however many instalments are late', async () => {
    const again = instalment('u4', 'Lina Ben Ali', { studentId: 'u1', label: 'Octobre' });
    const screen = await open({ [UNPAID]: () => json(200, [LINA, again]) });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Relancer les parents');

    expect(screen.shows('Relancer les parents de 1 enfant ?')).toBe(true);
  });

  it('says who gets no SMS, whom nothing reaches, who was left out, and why', async () => {
    const screen = await open({
      [REMIND]: () => reminders(5, 2, { recentlyReminded: 3, withoutParent: 1, left: 1 }, 2),
    });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');

    const news = [
      "Rappels en cours d'envoi aux parents de 5 enfants.",
      "Pas de SMS pour 2 d'entre eux : aucun numéro de téléphone n'est connu.",
      "Rien n'arrive aux parents de 2 d'entre eux, ni SMS, ni e-mail, ni notification : ils ne verront ce rappel qu'en ouvrant Klasso. Prévenez-les vous-même.",
      '3 enfants : un rappel est déjà parti il y a moins de 24 heures.',
      "1 enfant : aucun parent n'a de compte. Rattachez-en un depuis sa fiche.",
      '1 enfant parti : ses parents ne reçoivent plus de messages.',
    ];
    expect(screen.texts()).toContain(news.join('\n'));
  });

  it('never says that a reminder has gone when none has', async () => {
    const screen = await open({ [REMIND]: () => reminders(0, 0, { recentlyReminded: 1 }) });

    await tick(screen, 'Lina');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');

    expect(screen.texts()).toContain(
      "Aucun rappel n'est parti.\n1 enfant : un rappel est déjà parti il y a moins de 24 heures.",
    );
  });

  it('says why it was refused, and keeps what was ticked', async () => {
    const screen = await open({ [REMIND]: REFUSED });

    await tick(screen, 'Lina');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');
    expect(screen.shows("Aucun rappel n'est parti. La raison du refus.")).toBe(true);

    await screen.press('Annuler');
    expect(ticked(screen)).toEqual([false, true, false]);
  });
});

describe('invoicing what is late', () => {
  it('asks first, then offers to record the payment of the invoice', async () => {
    let invoiceId: string | null = null;
    const { sent, route } = listening(() => {
      invoiceId = 'invoice-1';
      return json(200, { invoices: 1, installments: 1, amount: 80, skipped: 0 });
    });
    const screen = await open({
      [UNPAID]: () => json(200, [{ ...LINA, invoiceId }, ADAM]),
      [INVOICE]: route,
    });

    await tick(screen, 'Lina');
    expect(buttons(screen)).not.toContain('Encaisser un paiement');
    await screen.press('Facturer');
    expect(screen.shows('Facturer 1 échéance ?')).toBe(true);
    expect(screen.texts().map(plain)).toContain(
      '1 facture de 80,000 TND. Les parents la voient dans leur application.',
    );
    await screen.pressInDialog('Facturer');

    expect(sent).toEqual([{ installmentIds: ['u1'] }]);
    expect(screen.shows('1 facture créée.')).toBe(true);
    expect(ticked(screen)).toEqual([false, true, false]);
    expect(buttons(screen)).not.toContain('Facturer');

    await screen.press('Encaisser un paiement');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/manage/finance',
      params: { receive: 'invoice-1' },
    });
  });

  it('says how many invoices that makes: one per child and per due day', async () => {
    const november = { label: 'Décembre', dueDate: '2026-12-05T00:00:00.000Z' };
    const owed = [
      LINA,
      instalment('u6', 'Lina Ben Ali', { studentId: 'u1', feeName: 'Cantine', amount: 20.5 }),
      instalment('u7', 'Lina Ben Ali', { studentId: 'u1', ...november }),
      instalment('u8', 'Nour Jaziri'),
      // On an invoice already: it makes none.
      { ...ADAM, ...november },
    ];
    const screen = await open({ [UNPAID]: () => json(200, owed) });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Facturer');

    expect(screen.shows('Facturer 4 échéances ?')).toBe(true);
    expect(screen.texts().map(plain)).toContain(
      "3 factures, une par enfant et par date d'échéance, 260,500 TND en tout. " +
        'Les parents les voient dans leur application.',
    );
  });

  it('sends only what is on no invoice yet, and says what was invoiced meanwhile', async () => {
    const { sent, route } = listening(() =>
      json(200, { invoices: 0, installments: 0, amount: 0, skipped: 1 }),
    );
    const screen = await open({ [INVOICE]: route });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Facturer');
    await screen.pressInDialog('Facturer');

    expect(sent).toEqual([{ installmentIds: ['u1'] }]);
    expect(screen.texts()).toContain(
      "Rien n'est facturé.\n1 échéance était déjà facturée, payée ou retirée.",
    );
  });

  it('does not offer one payment for several invoices', async () => {
    const other = instalment('u5', 'Nour Jaziri', { invoiceId: 'invoice-5' });
    const screen = await open({ [UNPAID]: () => json(200, [ADAM, other]) });

    await tick(screen, 'Tout sélectionner');

    expect(buttons(screen)).not.toContain('Facturer');
    expect(buttons(screen)).not.toContain('Encaisser un paiement');
    expect(buttons(screen)).toContain('Relancer les parents');
  });

  it('says why it was refused', async () => {
    const screen = await open({ [INVOICE]: REFUSED });

    await tick(screen, 'Lina');
    await screen.press('Facturer');
    await screen.pressInDialog('Facturer');

    expect(screen.shows("Rien n'est facturé. La raison du refus.")).toBe(true);
  });
});

describe('the page of what is late, in Arabic', () => {
  function expectArabic(screen: Screen, ...texts: string[]) {
    for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
    expect(latinWordsOn(screen)).toEqual([]);
  }

  it('is written in Arabic', async () => {
    expectArabic(await openInArabic(), 'لينا', 'غادر المؤسسة');
  });

  it('says that nothing is late', async () => {
    expectArabic(await openInArabic(withNothing(ARABIC_ROUTES)), 'لا يوجد قسط متأخر', '«المالية»');
  });

  it('says that it did not load, and offers to try again', async () => {
    const screen = await openInArabic(outOfReach(ARABIC_ROUTES));

    expectArabic(screen, 'تعذّر تحميل المبالغ غير المدفوعة.');
    expect(screen.allByRole('button', RETRY_IN_ARABIC)).toHaveLength(1);
  });

  it('asks and answers in Arabic', async () => {
    const screen = await openInArabic({
      [REMIND]: () =>
        reminders(2, 1, { notDue: 1, recentlyReminded: 2, withoutParent: 3, left: 11 }, 1),
      [INVOICE]: () => json(200, { invoices: 2, installments: 2, amount: 110, skipped: 1 }),
    });

    await tick(screen, 'تحديد الكل');
    await screen.press('فوترة');
    expectArabic(screen, 'فوترة قسطين؟');
    await screen.pressInDialog('فوترة');
    expectArabic(screen, 'أُنشئت فاتورتان.', 'قسط واحد كان مفوترًا');

    await screen.press('تذكير الأولياء');
    expectArabic(screen, 'تذكير أولياء طفلين؟');
    await screen.pressInDialog('تذكير');
    expectArabic(
      screen,
      'يُرسَل التذكير الآن إلى أولياء طفلين.',
      'طفل واحد: لم يعد هناك أي متأخر.',
    );
  });

  it('is for the direction only', async () => {
    const screen = await openInArabic({}, TEACHER);

    expectArabic(screen, 'الإدارة وحدها يمكنها عرض المبالغ غير المدفوعة.');
  });
});
