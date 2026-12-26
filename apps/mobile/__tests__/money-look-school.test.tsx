/** The invoices and the unpaid instalments of a school in V8: figures in ink, one filled button. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { StyleSheet, type ViewStyle } from 'react-native';

import { DEFAULT_THEME, semantic, statusColors } from '@klasso/ui-mobile';
import ManageUnpaidScreen from '@/app/(app)/manage/unpaid';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import type { Screen } from '@/lib/test-utils/render';
import { DIRECTION, backToFrench, listOf, openFor } from './support/in-language';
import { paymentOf } from './support/invoices';
import { chipColour, inkOf, lookOfButton, pulses } from './support/look';
import { PAY, lina, openPayment, paid } from './support/payment-sheet';
import { LIST, STATS, inFrench, listening, openIn } from './support/school-invoices';
import {
  ADAM,
  IN_ARABIC,
  LINA,
  UNPAID,
  boxes,
  instalment,
  open,
  tick,
} from './support/unpaid-page';

afterEach(async () => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  await backToFrench();
});

/** The dots drawn on the screen in the colour of what needs an action. */
const lateDots = (screen: Screen) =>
  screen.root.findAll(
    ({ type, props }) =>
      (type as unknown) === 'View' &&
      StyleSheet.flatten(props.style as ViewStyle)?.backgroundColor === statusColors.negative.dot,
  );

describe('the totals of the school', () => {
  beforeEach(() => visit('/manage/finance'));

  it('are four figures in ink: only what is late has a dot beside its word', async () => {
    const screen = await openIn('fr');

    for (const amount of [450.5, 150, 200.5, 100]) {
      expect(inkOf(screen, inFrench(amount))).toBe(semantic.text);
    }
    expect(lateDots(screen)).toHaveLength(1);
  });

  it('have no dot when nothing is late', async () => {
    const figures = { totalBilled: 450.5, totalPaid: 250, totalPending: 200.5, totalOverdue: 0 };
    const screen = await openIn('fr', { [STATS]: () => json(200, figures) });

    expect(lateDots(screen)).toEqual([]);
  });

  it('leave one filled button on the page, the one that writes an invoice', async () => {
    const screen = await openIn('fr', { [LIST]: () => listOf(lina()) });

    const receive = 'Encaisser un paiement pour Lina, Facture 2027-000001';
    expect(lookOfButton(screen, receive).backgroundColor).toBe(semantic.card);
    expect(lookOfButton(screen, 'Nouvelle facture').backgroundColor).toBe(DEFAULT_THEME.primary);
  });

  it('write what is left of a late invoice in ink', async () => {
    const screen = await openIn('fr', { [LIST]: () => listOf(lina({ isOverdue: true })) });

    expect(inkOf(screen, `Reste à payer : ${inFrench(100)}`)).toBe(semantic.text);
    expect(chipColour(screen, 'En retard')).toBe(statusColors.negative.bg);
  });
});

describe('a payment that is recorded', () => {
  beforeEach(() => visit('/manage/finance'));

  it('is felt once under the finger, however often the button was pressed', async () => {
    const felt = pulses();
    const { bodies, route } = listening(() => json(201, paid(paymentOf('p2', 100))));
    const screen = await openPayment({ [PAY]: route });
    // Opening the list, then the sheet, tells the hand nothing.
    expect(felt).toEqual([]);

    await pressTwice(screen, 'Encaisser');

    expect(bodies()).toHaveLength(1);
    expect(screen.shows('La facture est entièrement payée.')).toBe(true);
    expect(felt).toEqual(['success']);
  });

  it('is not felt when it is refused', async () => {
    const felt = pulses();
    const screen = await openPayment({
      [PAY]: () => json(409, { code: 'ANY', message: 'La raison du refus.' }),
    });

    await screen.press('Encaisser');

    expect(screen.shows("Le paiement n'est pas enregistré. La raison du refus.")).toBe(true);
    expect(felt).toEqual([]);
  });
});

describe('what families owe', () => {
  it('does not repeat that each instalment is late, in the list of what is late', async () => {
    visit('/manage/unpaid');
    const screen = await open();

    expect(screen.allByRole('text')).toEqual([]);
    expect(inkOf(screen, inFrench(80))).toBe(semantic.text);
  });

  it('tells what is late from what is still to come, for one pupil', async () => {
    visit('/manage/unpaid', { student: 'u1' });
    const january = instalment('u9', 'Lina Ben Ali', { label: 'Janvier', overdue: false });
    const screen = await open({
      [UNPAID]: ({ query }) => json(200, query.when === 'upcoming' ? [january] : [LINA]),
    });

    expect(chipColour(screen, 'En retard')).toBe(statusColors.negative.bg);
    expect(chipColour(screen, 'À régler')).toBe(statusColors.info.bg);
    const [, late, toCome] = boxes(screen);
    expect(late?.name.endsWith('2026-2027, En retard')).toBe(true);
    expect(toCome?.name.endsWith('2026-2027, À régler')).toBe(true);
  });

  it.each([
    ['es', 'Vencido', 'Pendiente de pago'],
    ['ar', 'متأخر', 'في انتظار الدفع'],
    ['en', 'Overdue', 'Awaiting payment'],
  ])(
    'says it in %s of an instalment, not in the words of an invoice',
    async (language, late, toCome) => {
      visit('/manage/unpaid', { student: 'u1' });
      const january = instalment('u9', 'لينا', { ...IN_ARABIC, overdue: false });
      const november = instalment('u1', 'لينا', IN_ARABIC);
      const screen = await openFor({ language, user: DIRECTION }, <ManageUnpaidScreen />, {
        [UNPAID]: ({ query }) => json(200, query.when === 'upcoming' ? [january] : [november]),
      });

      expect(screen.allByRole('text').map(({ props }) => props.accessibilityLabel)).toEqual([
        late,
        toCome,
      ]);
      expect(boxes(screen)[1]?.name.endsWith(late)).toBe(true);
    },
  );

  it('marks who has left the school without a colour that would ask for something', async () => {
    visit('/manage/unpaid');
    const gone = instalment('u3', 'Sami Gharbi', { studentLeft: true });
    const screen = await open({ [UNPAID]: () => json(200, [gone]) });

    expect(chipColour(screen, "A quitté l'établissement")).toBe(statusColors.neutral.bg);
  });

  it('shows what is ticked in the colour of the school, and tells the hand', async () => {
    visit('/manage/unpaid');
    const felt = pulses();
    const screen = await open({ [UNPAID]: () => json(200, [LINA, ADAM]) });
    const rowOf = (name: string) => {
      const row = boxes(screen).findIndex((box) => box.name.startsWith(name));
      return StyleSheet.flatten(screen.allByRole('checkbox')[row]?.props.style as ViewStyle);
    };

    await tick(screen, 'Lina Ben Ali');

    expect(rowOf('Lina Ben Ali').borderColor).toBe(DEFAULT_THEME.primary);
    expect(rowOf('Adam Trabelsi').borderColor).toBe(semantic.hairline);
    expect(felt).toEqual(['selection']);
  });
});
