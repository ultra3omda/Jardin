/** An invoice written by hand settles no fee: the form says it of a pupil who has some to invoice. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

import i18n from '@/lib/i18n';
import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { json, type ApiCall } from '@/lib/test-utils/fake-api';
import type { Screen } from '@/lib/test-utils/render';
import { backToFrench, listOf } from './support/in-language';
import { invoiceOf } from './support/invoices';
import { expectArabic, inArabic, listening, openIn } from './support/school-invoices';
import { UNPAID, instalment, plain } from './support/unpaid-page';

const CREATE = 'POST /api/billing/invoices';
const LATE = instalment('n1', 'Yasmine Ben Ali', { studentId: 's1' });
const NEXT = { ...LATE, installmentId: 'n2', amount: 220, overdue: false };

interface Owed {
  late?: object[];
  upcoming?: object[];
}

/** The API, for a school where one pupil, Yasmine, owes this. */
const routes = ({ late = [], upcoming = [] }: Owed) => ({
  'GET /api/students/directory': () =>
    listOf({ id: 's1', firstName: 'Yasmine', lastName: 'Ben Ali', className: 'CP A' }),
  [UNPAID]: ({ query }: ApiCall) => {
    if (query.studentId !== 's1') return json(400, {});
    return json(200, query.when === 'upcoming' ? upcoming : late);
  },
});

async function choosePupil(screen: Screen) {
  await screen.press('Nouvelle facture');
  await screen.press('Élève. Facultatif : rattacher un élève…');
  await screen.press('Ben Ali Yasmine', 'radio');
}

const textsOf = (screen: Screen) => screen.texts().map(plain);
const links = (screen: Screen) => screen.allByRole('link', 'Impayés');

beforeEach(() => visit('/manage/finance'));
afterEach(backToFrench);

describe('a new invoice for a pupil who has instalments to invoice', () => {
  it('says so once the pupil is chosen, and leads to them', async () => {
    const screen = await openIn('fr', routes({ late: [LATE], upcoming: [NEXT] }));
    await choosePupil(screen);

    expect(textsOf(screen)).toContain(
      'Yasmine Ben Ali a 2 échéances à facturer (300,000 TND). ' +
        'Une facture écrite ici ne les règle pas : facturez-les depuis « Impayés ».',
    );

    await screen.press('Impayés', 'link');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/manage/unpaid',
      params: { student: 's1' },
    });
    // The form would stay above the page it leads to.
    expect(screen.shows('Libellé de la ligne')).toBe(false);
  });

  it('counts only what is on no invoice yet', async () => {
    const invoiced = { ...LATE, invoiceId: 'i1' };
    const screen = await openIn('fr', routes({ late: [invoiced], upcoming: [NEXT] }));
    await choosePupil(screen);

    expect(textsOf(screen)).toContain(
      'Yasmine Ben Ali a 1 échéance à facturer (220,000 TND). ' +
        'Une facture écrite ici ne la règle pas : facturez-la depuis « Impayés ».',
    );
  });

  it.each<[string, Owed]>([
    ['owes nothing', {}],
    ['has everything on invoices', { upcoming: [{ ...NEXT, invoiceId: 'i1' }] }],
  ])('says nothing of a pupil who %s', async (_case, owed) => {
    const screen = await openIn('fr', routes(owed));
    await choosePupil(screen);

    expect(screen.shows('à facturer')).toBe(false);
    expect(links(screen)).toEqual([]);
  });

  it('says nothing when it cannot be read: the form serves as before', async () => {
    const screen = await openIn('fr', { ...routes({}), [UNPAID]: () => json(403, {}) });
    await choosePupil(screen);

    expect(links(screen)).toEqual([]);
    expect(screen.byRole('button', 'Créer').props.accessibilityState).not.toMatchObject({
      disabled: true,
    });
  });

  it('asks for the pupil before anything has to be typed', async () => {
    const screen = await openIn('fr', routes({}));
    await screen.press('Nouvelle facture');

    const asked = screen.texts();
    expect(asked.indexOf('Élève')).toBeGreaterThan(-1);
    expect(asked.indexOf('Élève')).toBeLessThan(asked.findIndex((text) => /^Titre/.test(text)));
  });

  it('can be written all the same, and keeps what was typed by whoever went to look', async () => {
    let answer: (response: Response) => void = () => undefined;
    const { bodies, route } = listening(() => new Promise((resolve) => (answer = resolve)));
    const screen = await openIn('fr', { ...routes({ late: [LATE] }), [CREATE]: route });
    await choosePupil(screen);
    await screen.type('Titre', 'Sortie au musée');
    await screen.press('Impayés', 'link');

    await screen.press('Nouvelle facture');
    expect(screen.field('Titre').props.value).toBe('Sortie au musée');
    await screen.type('Libellé de la ligne', "Billet d'entrée");
    await screen.type('Prix unitaire', '7,5');
    await screen.press('Créer');

    // Nothing closes the form before the answer.
    expect(links(screen)).toEqual([]);
    await screen.run(() => answer(json(201, invoiceOf('i3'))));
    expect(bodies()).toMatchObject([{ studentId: 's1', title: 'Sortie au musée' }]);
    expect(screen.shows('Facture 2027-000003 créée.')).toBe(true);
  });

  it('is written in Arabic too', async () => {
    const named = { ...LATE, studentName: 'ياسمين بن علي' };
    const screen = await openIn('ar', {
      ...routes({ late: [named], upcoming: [{ ...named, installmentId: 'n2', amount: 220 }] }),
      'GET /api/students/directory': () =>
        listOf({ id: 's1', firstName: 'ياسمين', lastName: 'بن علي', className: 'الأولى أ' }),
    });
    await screen.press('فاتورة جديدة');
    await screen.press('التلميذ. اختياري: ربط تلميذ…');
    await screen.press('بن علي ياسمين', 'radio');

    expectArabic(
      screen,
      `لدى ياسمين بن علي قسطان للفوترة (${inArabic(300)}).`,
      'فوترهما من صفحة «المبالغ غير المدفوعة».',
    );
    expect(screen.allByRole('link', 'المبالغ غير المدفوعة')).toHaveLength(1);
  });
});

it.each(['fr', 'en', 'es', 'ar'])('names the page as the tools do: %s', async (language) => {
  await i18n.changeLanguage(language);

  for (const count of [1, 2, 3, 11, 100]) {
    expect(i18n.t('finance.feesToInvoice', { count, name: '', amount: '' })).toContain(
      i18n.t('manage.entries.unpaid.title'),
    );
  }
});
