/** Cash that the open cash desk will not take: the sheet says so before the payment is recorded. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

import { visit } from '@/lib/test-utils/expo-router-mock';
import { empty, json } from '@/lib/test-utils/fake-api';
import { useFakeClock } from '@/lib/test-utils/render';
import { backToFrench } from './support/in-language';
import { NOW, expectArabic, openIn } from './support/school-invoices';

const CURRENT = 'GET /api/cash-register/current';
/** The 14th for the server, the 15th at the school. */
const OPENED_ON_THE_15TH = { id: 'cash-1', openedAt: '2027-01-14T23:30:00.000Z', movements: [] };

const NO_TILL = "Aucune caisse n'est ouverte : ces espèces n'entreront dans aucune caisse.";
const OPENED_LATER =
  "La caisse a été ouverte le 15/01/2027 : les espèces reçues avant n'y entrent pas.";

beforeEach(() => {
  useFakeClock(NOW);
  visit('/manage/finance', { receive: 'i1' });
});
afterEach(backToFrench);

describe('the cash of a payment', () => {
  it('goes into no cash desk while none is open', async () => {
    const screen = await openIn('fr', { [CURRENT]: () => empty(200) });

    expect(screen.shows(NO_TILL)).toBe(true);
    await screen.press('Moyen de paiement. Espèces');
    await screen.press('Virement', 'radio');
    expect(screen.shows(NO_TILL)).toBe(false);
  });

  it('does not go into one that was opened later, by the clock of the school', async () => {
    const screen = await openIn('fr', { [CURRENT]: () => json(200, OPENED_ON_THE_15TH) });
    expect(screen.shows('La caisse a été ouverte')).toBe(false);

    await screen.type('Payé le', '2027-01-14');
    expect(screen.shows(OPENED_LATER)).toBe(true);
    expect(screen.shows(NO_TILL)).toBe(false);

    // Half typed, it is not a day yet.
    await screen.type('Payé le', '2027-01-1');
    expect(screen.shows('La caisse a été ouverte')).toBe(false);
  });

  it('is not said to be out of the cash desk when it could not be read', async () => {
    const screen = await openIn('fr', { [CURRENT]: () => json(400, {}) });
    await screen.type('Payé le', '2020-01-01');

    expect(screen.shows('Payé le')).toBe(true);
    expect(screen.shows('aucune caisse')).toBe(false);
    expect(screen.shows('La caisse a été ouverte')).toBe(false);
  });

  it('is spoken of in the language of the reader', async () => {
    const screen = await openIn('ar', { [CURRENT]: () => json(200, OPENED_ON_THE_15TH) });
    await screen.type('تاريخ الدفع', '2027-01-14');

    expectArabic(screen, 'المبالغ النقدية المستلمة قبل ذلك لا تدخله.');
  });
});
