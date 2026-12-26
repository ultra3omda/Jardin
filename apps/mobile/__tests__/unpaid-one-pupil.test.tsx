/** What one pupil owes, late or still to come: the form of an invoice leads there. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { visit } from '@/lib/test-utils/expo-router-mock';
import { json, type ApiCall } from '@/lib/test-utils/fake-api';
import { backToFrench } from './support/in-language';
import {
  ADAM,
  INVOICE,
  IN_ARABIC,
  LINA,
  REMIND,
  UNPAID,
  boxes,
  buttons,
  expectArabic,
  instalment,
  listening,
  open,
  openInArabic,
  plain,
  reminders,
  tick,
} from './support/unpaid-page';

const JANUARY = instalment('u9', 'Lina Ben Ali', {
  studentId: 'u1',
  label: 'Janvier',
  dueDate: '2027-01-05T00:00:00.000Z',
  amount: 220,
  overdue: false,
});

/** Lina is one of those who owe; January is not due yet. */
function owed({ late = [LINA] as object[], upcoming = [JANUARY] as object[] } = {}) {
  const asked: ApiCall['query'][] = [];
  const route = ({ query }: ApiCall) => {
    asked.push(query);
    if (!query.studentId) return json(200, [LINA, ADAM]);
    return json(200, query.when === 'upcoming' ? upcoming : late);
  };
  return { asked, route };
}

beforeEach(() => visit('/manage/unpaid', { student: 'u1' }));
afterEach(backToFrench);

describe('what one pupil owes', () => {
  it('is late or still to come, and says whose it is', async () => {
    const { asked, route } = owed();
    const screen = await open({ [UNPAID]: route });

    expect(asked).toEqual([{ studentId: 'u1' }, { studentId: 'u1', when: 'upcoming' }]);
    expect(screen.texts().map(plain)).toEqual(
      expect.arrayContaining([
        'Ce qui reste à payer pour Lina Ben Ali, en retard ou à venir.',
        '2 échéances, 300,000 TND à encaisser',
        'Échéance : 05/11/2026',
        'Échéance : 05/01/2027',
      ]),
    );
  });

  it('is left for what everybody owes, with nothing ticked', async () => {
    const { asked, route } = owed();
    const screen = await open({ [UNPAID]: route });
    await tick(screen, 'Lina Ben Ali, CE1 A, Scolarité, Novembre');

    await screen.press('Tout afficher');

    expect(asked.at(-1)).toEqual({});
    expect(boxes(screen).map(({ isTicked }) => isTicked)).toEqual([false, false, false]);
    expect(screen.shows('Adam Trabelsi')).toBe(true);
    expect(buttons(screen)).not.toContain('Tout afficher');
  });

  it('may be nothing any more, and everybody is one press away', async () => {
    const { route } = owed({ late: [], upcoming: [] });
    const screen = await open({ [UNPAID]: route });

    expect(screen.shows('Aucune échéance à payer')).toBe(true);
    expect(screen.shows('Les frais de cet enfant sont réglés.')).toBe(true);

    await screen.press('Tout afficher');
    expect(screen.shows('Adam Trabelsi')).toBe(true);
  });

  it('is invoiced whether it is late or not', async () => {
    const { sent, route } = listening(() =>
      json(200, { invoices: 2, installments: 2, amount: 300, skipped: 0 }),
    );
    const screen = await open({ [UNPAID]: owed().route, [INVOICE]: route });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Facturer');
    await screen.pressInDialog('Facturer');

    expect(sent).toEqual([{ installmentIds: ['u1', 'u9'] }]);
  });

  it('is reminded of only once it is late', async () => {
    const { sent, route } = listening(() => reminders({ sent: 1 }));
    const screen = await open({ [UNPAID]: owed().route, [REMIND]: route });

    await tick(screen, 'Lina Ben Ali, CE1 A, Scolarité, Janvier');
    expect(buttons(screen)).toContain('Facturer');
    expect(buttons(screen)).not.toContain('Relancer les parents');

    await tick(screen, 'Tout sélectionner');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');

    // A reminder invoices what it is about: January is neither asked for nor invoiced by it.
    expect(sent).toEqual([{ installmentIds: ['u1'] }]);
  });

  it('is written in Arabic too', async () => {
    const { route } = owed({ late: [instalment('u1', 'لينا', IN_ARABIC)], upcoming: [] });

    expectArabic(await openInArabic({ [UNPAID]: route }), 'أقساط لينا غير المدفوعة', 'عرض الكل');
  });

  it('may be nothing in Arabic too', async () => {
    const { route } = owed({ late: [], upcoming: [] });

    expectArabic(await openInArabic({ [UNPAID]: route }), 'لا يوجد قسط للدفع', '«المالية»');
  });
});
