/** The payslips on the phone of the direction: made, completed, issued, then only cancelled. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Linking, Platform } from 'react-native';

import StaffFileScreen from '@/app/(app)/manage/hr';
import { API_BASE_URL } from '@/lib/api/client';
import type { Payslip, PayslipLine } from '@/lib/api/hr';
import { formatAmount } from '@/lib/school/money';
import { visit } from '@/lib/test-utils/expo-router-mock';

import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import {
  appears,
  buttonNames,
  close,
  dangerButtons,
  disabledAmong,
  open,
  press,
  pressTwice,
  RENDER_TIMEOUT_MS,
  texts,
  type,
} from './support/screen';
import { pageOf, payslipOf, STAFF_ROUTES } from './support/staff-file';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

type Routes = Parameters<typeof fakeSchoolApi>[0];

const ONE = '/api/hr/payslips/payslip-1';

/** Opens the payslips of a school that has at most one, which `routes` may replace. */
async function openPayslips(
  payslip: Payslip | null,
  routes: (store: Store) => Routes = () => ({}),
) {
  const store: Store = { payslip };
  const calls = fakeSchoolApi({
    ...STAFF_ROUTES,
    'GET /api/hr/payslips': () => pageOf(...(store.payslip ? [store.payslip] : [])),
    [`GET ${ONE}`]: () => store.payslip ?? refuse(404),
    ...routes(store),
  });
  visit('/manage/hr', { tab: 'payslips' });
  await open(<StaffFileScreen />);
  return calls;
}

interface Store {
  payslip: Payslip | null;
}

const openTheOnly = () => press('Ouvrir : Sonia Ayari, novembre 2026');

/** What was sent to change something. */
const sent = (calls: Awaited<ReturnType<typeof openPayslips>>) =>
  calls.filter(({ route }) => !route.startsWith('GET '));

const said = () => texts().join(' | ');

const PRIME = { id: 'line-1', label: 'Prime', kind: 'EARNING', amount: '100' } as const;
const ADVANCE = { id: 'line-2', label: 'Avance', kind: 'DEDUCTION', amount: '2000.125' } as const;

beforeEach(() => {
  itIs('2026-12-23T09:00:00Z');
  signIn('SCHOOL_ADMIN');
});
afterEach(async () => {
  await close();
  jest.useRealTimers();
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

describe('the list of the payslips', () => {
  it('says whose, of which month, and how much is to be paid', async () => {
    await openPayslips(
      payslipOf({
        employeeName: 'Hédi Mansour',
        employeeActive: false,
        status: 'ISSUED',
        grossSalary: '1550.5',
        netSalary: '1500.375',
      }),
    );

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Hédi Mansour (compte désactivé)',
        'Novembre 2026',
        `Brut : ${formatAmount(1550.5)}`,
        `Net à payer : ${formatAmount(1500.375)}`,
        'Émise',
      ]),
    );
  });

  it('is said not to be there when it cannot be read', async () => {
    await openPayslips(null, () => ({ 'GET /api/hr/payslips': () => refuse(500) }));

    expect(texts()).toContain('Impossible de charger les fiches de paie.');
  });
});

it('a status and a kind of line that are newer than the app show their code', async () => {
  const kind = 'IN_KIND' as PayslipLine['kind'];
  const status = 'PAID' as Payslip['status'];
  const line = { id: 'line-9', label: 'Panier', kind, amount: '40' };
  await openPayslips(payslipOf({ status, components: [line] }));
  expect(texts()).toContain('PAID');

  await openTheOnly();

  expect(texts().filter((text) => text === 'PAID')).toHaveLength(2);
  expect(texts()).toContain('Panier (IN_KIND)');
});

describe('a new payslip', () => {
  const made = (store: Store): Routes => ({
    'POST /api/hr/payslips': () => (store.payslip = payslipOf()),
  });

  it('is made for a month, then shown to be completed', async () => {
    const calls = await openPayslips(null, made);

    await press('Générer une fiche de paie');
    await type('Mois', '2026-11');
    await press('Employé.');
    await press('Sonia Ayari');
    await press('Générer');

    expect(sent(calls)).toEqual([
      { route: 'POST /api/hr/payslips', body: { userId: 'sonia', period: '2026-11' } },
    ]);
    expect(texts()).toEqual(expect.arrayContaining(['Fiche de paie', 'Net à payer']));
    expect(buttonNames()).toContain('Émettre');
  });

  it('does not show an address that an import had to invent', async () => {
    const invented = { id: 'sami', firstName: 'Sami', lastName: 'Gharbi', deletedAt: null };
    await openPayslips(null, () => ({
      'GET /api/users/staff': () => pageOf({ ...invented, email: 'sami@school.invalid' }),
    }));

    await press('Générer une fiche de paie');
    await press('Employé.');

    expect(texts()).toEqual(expect.arrayContaining(['Sami Gharbi', "Pas d'adresse e-mail"]));
    expect(said()).not.toContain('sami@school.invalid');
  });

  it('is offered for those who left, while a notice may be paid', async () => {
    itIs('2027-02-10T09:00:00Z');
    const calls = await openPayslips(null, made);
    await press('Générer une fiche de paie');

    // Hédi left in October.
    await type('Mois', '2027-01');
    await press('Employé.');
    await press('Hédi Mansour (compte désactivé)');
    await type('Mois', '2027-02');
    await press('Générer');
    // Not offered any more, though they had been chosen for another month.
    expect(texts()).toContain('Choisissez un employé.');
    expect(sent(calls)).toEqual([]);

    await type('Mois', '2026-10');
    await press('Générer');
    expect(sent(calls)[0]?.body).toEqual({ userId: 'hedi', period: '2026-10' });
  });

  it('needs a month', async () => {
    const calls = await openPayslips(null, made);
    await press('Générer une fiche de paie');

    await type('Mois', '2026-13');
    await press('Générer');

    expect(texts()).toContain('Indiquez le mois, par exemple 2026-12.');
    expect(sent(calls)).toEqual([]);
  });

  it('is not made for a month to come, which is said under the month', async () => {
    const calls = await openPayslips(null, made);
    await press('Générer une fiche de paie');
    await press('Employé.');
    await press('Sonia Ayari');

    await type('Mois', '2027-01');
    await press('Générer');
    expect(said()).toContain("Ce mois n'a pas encore commencé.");
    expect(sent(calls)).toEqual([]);

    await type('Mois', '2026-12');
    expect(said()).not.toContain("Ce mois n'a pas encore commencé.");
    await press('Générer');
    expect(sent(calls)[0]?.body).toEqual({ userId: 'sonia', period: '2026-12' });
  });

  it('takes the month in the digits of an Arabic keyboard', async () => {
    const calls = await openPayslips(null, made);
    await press('Générer une fiche de paie');
    await press('Employé.');
    await press('Sonia Ayari');

    await type('Mois', '٢٠٢٦-١١');
    await press('Générer');

    expect(sent(calls)[0]?.body).toEqual({ userId: 'sonia', period: '2026-11' });
  });

  it('says why it cannot be made, and keeps what was chosen', async () => {
    await openPayslips(null, () => ({
      'POST /api/hr/payslips': () => refuse(400, { code: 'NO_ACTIVE_CONTRACT' }),
    }));

    await press('Générer une fiche de paie');
    await press('Employé.');
    await press('Karim Jebali');
    await press('Générer');

    expect(said()).toContain('Aucun contrat de cette personne ne couvre ce mois.');
    expect(buttonNames()).toContain('Employé. Karim Jebali');
  });
});

describe('a draft', () => {
  const withLines = payslipOf({
    components: [PRIME],
    grossSalary: '1550.5',
    netSalary: '1550.5',
  });

  it('shows what the net is made of, and what it does not replace', async () => {
    await openPayslips(
      payslipOf({
        components: [PRIME, { ...ADVANCE, amount: '50.125' }],
        grossSalary: '1550.5',
        totalDeductions: '50.125',
        netSalary: '1500.375',
      }),
    );
    await openTheOnly();

    const written = texts();
    const amountOf = (label: string) => written[written.lastIndexOf(label) + 1];
    expect(amountOf('Salaire de base')).toBe(formatAmount(1450.5));
    expect(amountOf('Prime (gain)')).toBe(`+${formatAmount(100)}`);
    expect(amountOf('Avance (retenue)')).toBe(formatAmount(-50.125));
    expect(amountOf('Brut')).toBe(formatAmount(1550.5));
    expect(amountOf('Retenues')).toBe(formatAmount(50.125));
    expect(amountOf('Net à payer')).toBe(formatAmount(1500.375));
    expect(said()).toContain('Klasso ne calcule ni les cotisations CNSS ni l');
  });

  it('says above its lines which days of the month the contract covers', async () => {
    const days = { firstDay: '2026-11-24', lastDay: '2026-11-30' };
    await openPayslips(payslipOf({ partialMonth: days }));
    await openTheOnly();

    const written = texts();
    const warning = written.findIndex((text) =>
      text.startsWith('Le contrat couvre seulement du 24/11/2026 au 30/11/2026'),
    );
    expect(warning).toBeGreaterThan(-1);
    expect(warning).toBeLessThan(written.indexOf('Salaire de base'));
  });

  it('says above its lines that the salary changed during the month', async () => {
    const salaryChange = { effectiveOn: '2026-11-16', before: '1300' };
    await openPayslips(payslipOf({ salaryChange }));
    await openTheOnly();

    expect(said()).toContain(
      `passe de ${formatAmount(1300)} à ${formatAmount(1450.5)} le 16/11/2026`,
    );
  });

  it('says above its lines how many hours a month paid by the hour was counted for', async () => {
    const hourlyPay = { rate: '12.5', weeklyHours: 18, monthlyHours: '78' };
    await openPayslips(payslipOf({ hourlyPay }));
    await openTheOnly();

    expect(said()).toContain(
      `Payé à l'heure, ${formatAmount(12.5)} : la fiche compte 78 heures, un mois moyen à 18 heures`,
    );
  });

  it('says nothing of the days of a month that is covered whole', async () => {
    await openPayslips(payslipOf({ partialMonth: null }));
    await openTheOnly();

    expect(said()).not.toContain('Le contrat couvre seulement');
  });

  const WAITING = ['Émettre', 'Supprimer', 'Retirer : Prime'];

  it('is neither issued nor deleted while a line is being added', async () => {
    let isHeld = false;
    await openPayslips(withLines, () => ({
      [`POST ${ONE}/components`]: async () => {
        isHeld = await appears(() => disabledAmong(...WAITING).length === WAITING.length);
        return withLines;
      },
    }));
    await openTheOnly();
    expect(disabledAmong(...WAITING)).toEqual([]);

    await type('Libellé', 'Transport');
    await type('Montant (TND)', '60');
    await press('Ajouter');

    expect(isHeld).toBe(true);
    expect(disabledAmong(...WAITING)).toEqual([]);
  });

  it('is neither issued nor deleted while a line is being taken off', async () => {
    let isHeld = false;
    await openPayslips(withLines, () => ({
      [`DELETE ${ONE}/components/line-1`]: async () => {
        isHeld = await appears(() => disabledAmong(...WAITING).length === WAITING.length);
        return withLines;
      },
    }));
    await openTheOnly();

    await press('Retirer : Prime');

    expect(isHeld).toBe(true);
    expect(disabledAmong(...WAITING)).toEqual([]);
  });

  it('is to be handed to somebody who cannot read it here any more', async () => {
    await openPayslips(payslipOf({ employeeActive: false }));
    await openTheOnly();

    await press('Émettre');

    expect(said()).toContain('Son compte est fermé');
    expect(said()).toContain('remettez-la-lui');
    expect(said()).not.toContain('pourra la lire');
  });

  it('is to be handed to somebody who never opens Klasso', async () => {
    await openPayslips(payslipOf({ employeeHasAccess: false }));
    await openTheOnly();

    await press('Émettre');

    expect(said()).toContain("n'a pas accès à Klasso : remettez-lui la fiche");
    expect(said()).not.toContain('pourra la lire');
  });

  it('keeps the line that is typed until the school has recorded it', async () => {
    let isDown = true;
    const calls = await openPayslips(payslipOf(), (store) => ({
      [`POST ${ONE}/components`]: () => (isDown ? refuse(500) : (store.payslip = withLines)),
    }));
    await openTheOnly();

    await type('Libellé', ' Prime ');
    await type('Montant (TND)', '100');
    await press('Ajouter');
    expect(said()).toContain("La ligne n'est pas ajoutée.");

    isDown = false;
    await press('Ajouter');
    expect(texts()).toContain('Prime (gain)');
    expect(said()).not.toContain("La ligne n'est pas ajoutée.");
    expect(sent(calls).map(({ body }) => body)).toEqual([
      { label: 'Prime', kind: 'EARNING', amount: 100 },
      { label: 'Prime', kind: 'EARNING', amount: 100 },
    ]);

    // Emptied: pressing again adds nothing.
    await press('Ajouter');
    expect(texts()).toEqual(
      expect.arrayContaining(['Donnez un libellé à cette ligne.', 'Indiquez le montant.']),
    );
    expect(sent(calls)).toHaveLength(2);
  });

  it('has a line once, even when the button is pressed twice in a row', async () => {
    const calls = await openPayslips(payslipOf(), () => ({
      [`POST ${ONE}/components`]: () => withLines,
    }));
    await openTheOnly();

    await type('Libellé', 'Prime');
    await type('Montant (TND)', '100');
    await pressTwice('Ajouter');

    expect(sent(calls)).toHaveLength(1);
  });

  it('takes a deduction, and warns about a line that is already there', async () => {
    const calls = await openPayslips(withLines, () => ({
      [`POST ${ONE}/components`]: () => withLines,
    }));
    await openTheOnly();

    await type('Libellé', 'prime');
    expect(texts()).toContain('Un gain « Prime » est déjà sur cette fiche.');
    await press('Type.');
    await press('Retenue');
    expect(said()).not.toContain('« Prime » est déjà sur cette fiche.');

    await type('Montant (TND)', '12.3456');
    await press('Ajouter');
    expect(texts()).toContain('Un montant a trois décimales au plus.');
    await type('Montant (TND)', '12,345');
    await press('Ajouter');

    expect(sent(calls).map(({ body }) => body)).toEqual([
      { label: 'prime', kind: 'DEDUCTION', amount: 12.345 },
    ]);
  });

  it('loses a line that is taken off', async () => {
    const calls = await openPayslips(withLines, (store) => ({
      [`DELETE ${ONE}/components/line-1`]: () => (store.payslip = payslipOf()),
    }));
    await openTheOnly();

    await press('Retirer : Prime');

    expect(sent(calls).map(({ route }) => route)).toEqual([`DELETE ${ONE}/components/line-1`]);
    expect(texts()).not.toContain('Prime (gain)');
  });

  it('cannot be issued while the deductions exceed the gross', async () => {
    await openPayslips(
      payslipOf({ components: [ADVANCE], totalDeductions: '2000.125', netSalary: '-549.625' }),
    );
    await openTheOnly();

    expect(said()).toContain('Le net à payer est négatif');
    await expect(press('Émettre')).rejects.toThrow('disabled');
  });

  it('is issued once the net to pay was confirmed', async () => {
    const calls = await openPayslips(withLines, (store) => ({
      [`POST ${ONE}/issue`]: () =>
        (store.payslip = {
          ...withLines,
          status: 'ISSUED',
          issuedAt: '2026-12-23T09:00:00.000Z',
        }),
    }));
    await openTheOnly();

    await press('Émettre');
    expect(said()).toContain(`Net à payer : ${formatAmount(1550.5)}.`);
    expect(sent(calls)).toEqual([]);
    await press('Émettre');

    expect(sent(calls).map(({ route }) => route)).toEqual([`POST ${ONE}/issue`]);
    expect(texts()).toContain('Émise le 23/12/2026');
    expect(
      buttonNames().filter((name) => /^(Émettre|Ajouter|Supprimer|Retirer)/.test(name)),
    ).toEqual([]);
  });

  it('goes away once it is confirmed', async () => {
    const calls = await openPayslips(payslipOf(), (store) => ({
      [`DELETE ${ONE}`]: () => {
        store.payslip = null;
        return null;
      },
    }));
    await openTheOnly();

    await press('Supprimer');
    expect(sent(calls)).toEqual([]);
    await press('Supprimer');

    expect(sent(calls).map(({ route }) => route)).toEqual([`DELETE ${ONE}`]);
    expect(texts()).toContain('Aucune fiche de paie');
  });
});

describe('an issued payslip', () => {
  const issued = payslipOf({ status: 'ISSUED', issuedAt: '2026-12-01T09:00:00.000Z' });
  const cancelled = payslipOf({
    status: 'CANCELLED',
    issuedAt: '2026-12-01T09:00:00.000Z',
    cancelledVersions: [
      {
        reason: 'Prime oubliée',
        issuedAt: '2026-12-01T09:00:00.000Z',
        cancelledAt: '2026-12-23T09:00:00.000Z',
        baseSalary: '1450.5',
        grossSalary: '1450.5',
        totalDeductions: '0',
        netSalary: '1450.5',
      },
    ],
  });

  it('is cancelled with a reason, then replaced by a new draft', async () => {
    const calls = await openPayslips(issued, (store) => ({
      [`POST ${ONE}/cancel`]: () => (store.payslip = cancelled),
      'POST /api/hr/payslips': () =>
        (store.payslip = payslipOf({ cancelledVersions: cancelled.cancelledVersions })),
    }));
    await openTheOnly();

    await press('Annuler la fiche');
    expect(texts()).toContain('Annuler cette fiche de paie ?');
    // « Annuler » beside « Annuler la fiche » would be read as the same answer.
    expect(buttonNames()).toContain('Retour');
    expect(buttonNames()).not.toContain('Annuler');
    await press('Annuler la fiche');
    expect(texts()).toContain('Donnez le motif.');
    expect(sent(calls)).toEqual([]);

    await type("Motif de l'annulation", 'Prime oubliée');
    await press('Annuler la fiche');
    expect(texts()).toContain('Annulée le 23/12/2026. Motif : Prime oubliée');

    await press('Générer une nouvelle fiche');
    expect(sent(calls)).toEqual([
      { route: `POST ${ONE}/cancel`, body: { reason: 'Prime oubliée' } },
      { route: 'POST /api/hr/payslips', body: { userId: 'sonia', period: '2026-11' } },
    ]);
    expect(buttonNames()).toContain('Émettre');
    expect(said()).toContain(
      `Remplace la fiche émise le 01/12/2026, annulée le 23/12/2026 (net ${formatAmount(1450.5)}). Motif : Prime oubliée`,
    );
  });

  it('is not cancelled by the way back', async () => {
    const calls = await openPayslips(issued);
    await openTheOnly();
    await press('Annuler la fiche');

    await press('Retour');

    expect(texts()).not.toContain('Annuler cette fiche de paie ?');
    expect(sent(calls)).toEqual([]);
  });

  it('is cancelled in red, and told by the direction to somebody whose account is closed', async () => {
    await openPayslips({ ...issued, employeeActive: false });
    await openTheOnly();
    await press('Annuler la fiche');

    expect(dangerButtons()).toEqual(['Annuler la fiche']);
    expect(said()).toContain('Son compte est fermé : prévenez cette personne');
    expect(said()).not.toContain('lira le motif');
  });

  it('is shown by the browser of the phone, at an address that needs no session', async () => {
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const url = `${ONE}/pdf?link=two-minutes`;
    let isRefused = true;
    const calls = await openPayslips(issued, () => ({
      'POST /api/document-links': () => (isRefused ? refuse(500) : { url }),
    }));
    await openTheOnly();
    // Only said to who reads the app in another language.
    expect(said()).not.toContain('Le PDF est en français.');

    await press('Ouvrir le PDF');
    expect(said()).toContain("La fiche n'est pas ouverte.");
    expect(opened).not.toHaveBeenCalled();

    isRefused = false;
    await press('Ouvrir le PDF');
    expect(said()).not.toContain("La fiche n'est pas ouverte.");
    expect(sent(calls)).toEqual(
      Array(2).fill({ route: 'POST /api/document-links', body: { path: `${ONE}/pdf` } }),
    );
    expect(opened).toHaveBeenCalledWith(`${API_BASE_URL}${url}`);
  });

  it('is saved under its month and its employee in a browser', async () => {
    const link = { href: '', download: '', click: jest.fn() };
    Object.assign(globalThis, { document: { createElement: () => link } });
    jest.replaceProperty(Platform, 'OS', 'web');
    jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
    let isDown = true;
    await openPayslips(issued, () => ({
      [`GET ${ONE}/pdf`]: () => (isDown ? refuse(500) : 'pdf'),
    }));
    await openTheOnly();

    await press('Télécharger le PDF');
    expect(said()).toContain("Le PDF n'est pas téléchargé.");
    expect(link.click).not.toHaveBeenCalled();

    isDown = false;
    await press('Télécharger le PDF');

    expect(link).toMatchObject({
      href: 'blob:file',
      download: 'Fiche de paie novembre 2026 Sonia Ayari.pdf',
    });
    expect(link.click).toHaveBeenCalledTimes(1);
  });
});
