/** The invoices and the unpaid instalments of a school in V8: figures in ink, one filled button. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { StyleSheet, type ViewStyle } from 'react-native';

import { DEFAULT_THEME, semantic, statusColors } from '@klasso/ui-mobile';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import { pressTwice } from '@/lib/test-utils/press-twice';
import type { Screen } from '@/lib/test-utils/render';
import { backToFrench, listOf } from './support/in-language';
import { paymentOf } from './support/invoices';
import { chipColour, inkOf, lookOfButton, pulses } from './support/look';
import { PAY, lina, openPayment, paid } from './support/payment-sheet';
import { LIST, STATS, inFrench, listening, openIn } from './support/school-invoices';
import { ADAM, LINA, UNPAID, boxes, instalment, open, tick } from './support/unpaid-page';

const SUCCESS_PULSE_MS = 20;
const SELECTION_PULSE_MS = 10;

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
    const pulse = pulses();
    const { bodies, route } = listening(() => json(201, paid(paymentOf('p2', 100))));
    const screen = await openPayment({ [PAY]: route });
    pulse.mockClear();

    await pressTwice(screen, 'Encaisser');

    expect(bodies()).toHaveLength(1);
    expect(screen.shows('La facture est entièrement payée.')).toBe(true);
    expect(pulse.mock.calls).toEqual([[SUCCESS_PULSE_MS]]);
  });

  it('is not felt when it is refused', async () => {
    const pulse = pulses();
    const screen = await openPayment({
      [PAY]: () => json(409, { code: 'ANY', message: 'La raison du refus.' }),
    });
    pulse.mockClear();

    await screen.press('Encaisser');

    expect(screen.shows("Le paiement n'est pas enregistré. La raison du refus.")).toBe(true);
    expect(pulse).not.toHaveBeenCalled();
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

  it('marks who has left the school without a colour that would ask for something', async () => {
    visit('/manage/unpaid');
    const gone = instalment('u3', 'Sami Gharbi', { studentLeft: true });
    const screen = await open({ [UNPAID]: () => json(200, [gone]) });

    expect(chipColour(screen, "A quitté l'établissement")).toBe(statusColors.neutral.bg);
  });

  it('shows what is ticked in the colour of the school, and tells the hand', async () => {
    visit('/manage/unpaid');
    const pulse = pulses();
    const screen = await open({ [UNPAID]: () => json(200, [LINA, ADAM]) });
    const rowOf = (name: string) => {
      const row = boxes(screen).findIndex((box) => box.name.startsWith(name));
      return StyleSheet.flatten(screen.allByRole('checkbox')[row]?.props.style as ViewStyle);
    };

    await tick(screen, 'Lina Ben Ali');

    expect(rowOf('Lina Ben Ali').borderColor).toBe(DEFAULT_THEME.primary);
    expect(rowOf('Adam Trabelsi').borderColor).toBe(semantic.hairline);
    expect(pulse.mock.calls).toEqual([[SELECTION_PULSE_MS]]);
  });
});
