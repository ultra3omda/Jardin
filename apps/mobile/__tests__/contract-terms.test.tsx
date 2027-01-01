/** What the law asks of a contract, on a phone: why it has a term, its trial, its last day. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import StaffFileScreen from '@/app/(app)/manage/hr';
import MyFileScreen from '@/app/(app)/manage/my-file';
import type { EmploymentContract } from '@/lib/api/hr';
import { formatAmount } from '@/lib/school/money';
import { visit } from '@/lib/test-utils/expo-router-mock';

import { fakeSchoolApi, signIn } from './support/fake-school-api';
import { close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';
import { contractOf, pageOf, STAFF_ROUTES } from './support/staff-file';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

const CONTRACT = '/api/hr/contracts/contract-1';
const FIXED_TERM = { type: 'CDD', endDate: '2027-06-30T00:00:00.000Z' } as const;
const WEEKLY_HOURS = 'Heures par semaine';

async function openContracts(...contracts: EmploymentContract[]) {
  const calls = fakeSchoolApi({
    ...STAFF_ROUTES,
    'GET /api/hr/contracts': () => pageOf(...contracts),
    [`PATCH ${CONTRACT}`]: () => contractOf(),
    [`POST ${CONTRACT}/end`]: () => contractOf(),
  });
  visit('/manage/hr', {});
  await open(<StaffFileScreen />);
  return () => calls.filter(({ route }) => !route.startsWith('GET ')).map(({ body }) => body);
}

const said = () => texts().join(' | ');

beforeEach(() => {
  itIs('2026-12-23T09:00:00Z');
  signIn('SCHOOL_ADMIN');
});
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

describe('the terms of a contract', () => {
  it('ask why it has a term, and lose the trial period that this forbids', async () => {
    const sent = await openContracts(contractOf({ trialEndDate: '2027-01-31' }));
    await press('Modifier : Sonia Ayari');

    await press('Type de contrat.');
    await press('CDD');
    await type('Fin', '2027-06-30');
    expect(texts()).not.toContain("Fin de la période d'essai");
    await press('Enregistrer');
    expect(said()).toMatch(/que dans trois cas. Indiquez lequel/);
    expect(sent()).toEqual([]);

    await press('Motif de la durée déterminée.');
    await press("Remplacement d'un employé absent");
    await press('Enregistrer');
    expect(sent()).toEqual([
      {
        type: 'CDD',
        endDate: '2027-06-30',
        fixedTermReason: 'REPLACEMENT',
        trialEndDate: null,
      },
    ]);
  });

  it('refuse a trial period that is too long, then offer to renew it', async () => {
    const sent = await openContracts(contractOf());
    await press('Modifier : Sonia Ayari');
    expect(texts()).not.toContain("Essai renouvelé jusqu'au");

    await type("Fin de la période d'essai", '2027-03');
    await press('Enregistrer');
    await type("Fin de la période d'essai", '2027-03-01');
    await press('Enregistrer');
    expect(sent()).toEqual([]);

    await type("Fin de la période d'essai", '2026-12-31');
    await type("Essai renouvelé jusqu'au", '2027-04-30');
    await press('Enregistrer');
    expect(sent()).toEqual([{ trialEndDate: '2026-12-31', trialRenewedUntil: '2027-04-30' }]);
  });

  it('paid by the hour, name the rate and ask for the hours of a week', async () => {
    const sent = await openContracts(contractOf({ type: 'VACATAIRE', weeklyHours: null }));
    await press('Modifier : Sonia Ayari');

    await press('Paie.');
    await press("À l'heure");
    await type('Taux horaire au début du contrat (TND)', '12,500');
    await press('Enregistrer');
    expect(sent()).toEqual([]);

    await type(WEEKLY_HOURS, '18');
    await press('Enregistrer');
    expect(sent()).toEqual([{ payBasis: 'HOURLY', baseSalary: 12.5, weeklyHours: 18 }]);
  });

  it('that were never written do not hold back the rest', async () => {
    const sent = await openContracts(contractOf({ type: 'TEMPS_PARTIEL', weeklyHours: null }));
    expect(said()).toContain('À compléter : heures par semaine');
    await press('Modifier : Sonia Ayari');

    await type('Notes', 'Signé en deux exemplaires');
    await press('Enregistrer');

    expect(sent()).toEqual([{ notes: 'Signé en deux exemplaires' }]);
  });
});

describe('the end of a contract', () => {
  it('is today unless told otherwise, and has a reason', async () => {
    const sent = await openContracts(contractOf());
    await press('Clôturer : Sonia Ayari');
    await press('Clôturer');
    expect(said()).toContain('Choisissez le motif de la fin.');

    await type('Dernier jour travaillé', '2026-08-31');
    await press('Clôturer');
    expect(said()).toContain('Choisissez un jour entre le début du contrat et sa fin prévue.');
    expect(sent()).toEqual([]);

    await type('Dernier jour travaillé', '2027-01-31');
    await press('Motif de la fin.');
    await press('Départ à la retraite');
    await press('Clôturer');
    expect(sent()).toEqual([{ endedOn: '2027-01-31', endReason: 'RETIREMENT' }]);
  });

  it('planned for later is said, and the contract runs until then', async () => {
    await openContracts(contractOf({ endedOn: '2027-03-31', endReason: 'RESIGNATION' }));

    expect(said()).toContain('CDI, du 01/09/2026 au 31/03/2027');
    expect(said()).toContain('Départ prévu le 31/03/2027 : Démission');
    expect(texts()).toContain('En cours');
  });

  it('is taken back by emptying its last day', async () => {
    const ended = { status: 'ENDED', endedOn: '2026-10-15', endReason: 'AGREEMENT' } as const;
    const sent = await openContracts(contractOf(ended));
    expect(said()).toContain("Motif de la fin : Accord entre l'école et l'employé");
    await press('Modifier : Sonia Ayari');

    await type('Dernier jour travaillé', '');
    await press('Enregistrer');

    expect(sent()).toEqual([{ endedOn: null, endReason: null }]);
  });
});

it('a contract says what has to be decided within thirty days, and what it lacks', async () => {
  await openContracts(
    contractOf({ trialEndDate: '2027-01-10' }),
    contractOf({
      ...FIXED_TERM,
      id: 'contract-2',
      userId: 'karim',
      employeeName: 'Karim Jebali',
      endDate: '2027-01-15T00:00:00.000Z',
    }),
  );

  expect(texts()).toEqual(
    expect.arrayContaining([
      "Période d'essai jusqu'au 10/01/2027",
      'Arrive à son terme le 15/01/2027',
      'À compléter : motif de la durée déterminée',
    ]),
  );
});

it('an employee reads the terms of their contract, not what the direction has left to do', async () => {
  signIn('TEACHER');
  const mine = contractOf({ type: 'VACATAIRE', payBasis: 'HOURLY', baseSalary: '12.5' });
  const before = contractOf({ ...FIXED_TERM, id: 'contract-2', fixedTermReason: 'SEASONAL' });
  const noReason = contractOf({ ...FIXED_TERM, id: 'contract-3' });
  fakeSchoolApi({ 'GET /api/hr/contracts': () => pageOf(mine, before, noReason) });
  visit('/manage/my-file', { tab: 'contract' });
  await open(<MyFileScreen />);

  expect(said()).toContain(`${formatAmount(12.5)} par heure`);
  expect(texts()).toContain('Travail saisonnier, ou qui par nature exclut un CDI');
  expect(said()).not.toContain('À compléter');
});
