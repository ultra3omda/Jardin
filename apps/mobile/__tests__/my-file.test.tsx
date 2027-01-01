/** "Mon dossier" on the phone of an employee: their leave, their payslips, their contract. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { act } from 'react';

import MyFileScreen from '@/app/(app)/manage/my-file';
import { formatAmount } from '@/lib/school/money';
import { router, visit } from '@/lib/test-utils/expo-router-mock';

import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import {
  buttonNames,
  close,
  open,
  press,
  pressTwice,
  RENDER_TIMEOUT_MS,
  texts,
  type,
} from './support/screen';
import { contractOf, leaveOf, pageOf, payslipOf } from './support/staff-file';
import { itIs } from './support/today';

jest.setTimeout(RENDER_TIMEOUT_MS);

/**
 * What can be pressed, each once: a button of the design system is found at each of its layers
 * (`Tap`, then the `Pressable` it draws), under the same name. Only those layers are merged: in
 * these tests two entries never bear the same name, so a button offered on the wrong entry is
 * still counted.
 */
const offeredOnce = () => [...new Set(buttonNames())];

type Routes = Parameters<typeof fakeSchoolApi>[0];

const ME = { userId: 'user-TEACHER', employeeName: 'Test TEACHER' };

/** Another leave, on other days: its buttons do not bear the names of those of the first. */
const ANSWERED = {
  id: 'leave-2',
  startDate: '2027-02-01T00:00:00.000Z',
  endDate: '2027-02-03T00:00:00.000Z',
};

const BALANCE = {
  ...ME,
  year: 2026,
  allowanceDays: 21,
  takenDays: 23,
  remainingDays: -2,
};

async function openMyFile(routes: Routes, tab?: string) {
  const calls = fakeSchoolApi({
    'GET /api/hr/leaves': () => pageOf(),
    'GET /api/hr/leaves/balance': () => BALANCE,
    ...routes,
  });
  visit('/manage/my-file', tab ? { tab } : {});
  await open(<MyFileScreen />);
  return calls;
}

/** What was sent to change something. */
const sent = (calls: Awaited<ReturnType<typeof openMyFile>>) =>
  calls.filter(({ route }) => !route.startsWith('GET '));

const said = () => texts().join(' | ');

beforeEach(() => {
  itIs('2026-12-23T09:00:00Z');
  signIn('TEACHER');
});
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

describe('the parts of the file', () => {
  it('move to the one a notification is about, even when the file is open on another', async () => {
    await openMyFile({ 'GET /api/hr/payslips': () => pageOf() }, 'leaves');
    expect(buttonNames()).toContain('Demander un congé');

    await press('Fiches de paie');
    expect(buttonNames()).not.toContain('Demander un congé');

    await act(async () => router.setParams({ tab: 'leaves' }));
    expect(buttonNames()).toContain('Demander un congé');
  });
});

describe('my leave', () => {
  it('says what was asked, what was answered, and what is left', async () => {
    await openMyFile({
      'GET /api/hr/leaves': () =>
        pageOf(
          leaveOf({ ...ME, reason: 'Mariage' }),
          leaveOf({
            ...ME,
            id: 'leave-2',
            type: 'UNPAID',
            status: 'REJECTED',
            reviewNote: 'Examens cette semaine',
          }),
        ),
    });

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Congés payés en 2026 : 23 jours pris sur 21, soit 2 de trop.',
        'Congé payé',
        'Du 04/01/2027 au 06/01/2027 (3 jours)',
        'Motif : Mariage',
        'En attente',
        'Congé sans solde',
        'Réponse : Examens cette semaine',
        'Refusé',
      ]),
    );
    // Their own request is never theirs to answer.
    expect(buttonNames().some((name) => /^(Approuver|Refuser)/.test(name))).toBe(false);
  });

  it('is asked for oneself, on whole days', async () => {
    const calls = await openMyFile({ 'POST /api/hr/leaves': () => leaveOf(ME) });
    expect(said()).toContain("Vous n'avez pas encore demandé de congé.");

    await press('Demander un congé');
    expect(buttonNames().some((name) => name.startsWith('Pour.'))).toBe(false);
    await press('Type de congé.');
    await press('Congé maladie');
    await type('Début', '2027-01-06');
    await type('Fin', '2027-01-04');
    await press('Envoyer la demande');
    expect(texts()).toContain('La date de fin ne peut pas être avant la date de début.');
    expect(sent(calls)).toEqual([]);

    await type('Fin', '2027-01-06');
    await pressTwice('Envoyer la demande');

    expect(sent(calls)).toEqual([
      {
        route: 'POST /api/hr/leaves',
        body: { type: 'SICK', startDate: '2027-01-06', endDate: '2027-01-06' },
      },
    ]);
  });

  it('is not asked for on days that are too far, which is said under them', async () => {
    const calls = await openMyFile({});
    await press('Demander un congé');

    await type('Début', '2027-01-04');
    await type('Fin', '2062-01-06');
    await press('Envoyer la demande');

    expect(said()).toContain("Ces dates sont trop loin d'aujourd'hui");
    expect(sent(calls)).toEqual([]);
  });

  it('keeps the request on screen when it was not sent', async () => {
    await openMyFile({ 'POST /api/hr/leaves': () => refuse(500) });

    await press('Demander un congé');
    await type('Début', '2027-01-04');
    await type('Fin', '2027-01-06');
    await press('Envoyer la demande');

    expect(said()).toContain('Le serveur ne répond pas correctement.');
    expect(buttonNames()).toContain('Envoyer la demande');
  });

  it('can be taken back until the direction has answered', async () => {
    const calls = await openMyFile({
      'GET /api/hr/leaves': () =>
        pageOf(leaveOf(ME), leaveOf({ ...ME, ...ANSWERED, status: 'APPROVED' })),
      'DELETE /api/hr/leaves/leave-1': () => null,
    });
    // Offered on the request that waits, and not on the one of February, which is answered.
    const offered = offeredOnce().filter((name) => name.startsWith('Annuler la demande :'));
    expect(offered).toEqual(['Annuler la demande : du 04/01/2027 au 06/01/2027']);

    await press('Annuler la demande');
    expect(said()).toContain("La direction n'aura plus à y répondre.");
    await press('Annuler la demande');

    expect(sent(calls).map(({ route }) => route)).toEqual(['DELETE /api/hr/leaves/leave-1']);
  });

  it('is asked for again when it could not be read', async () => {
    let isDown = true;
    await openMyFile({
      'GET /api/hr/leaves': () => (isDown ? refuse(500) : pageOf(leaveOf(ME))),
    });
    expect(texts()).toContain('Impossible de charger vos congés.');

    isDown = false;
    await press('Réessayer');

    expect(texts()).toContain('Congé payé');
  });
});

describe('my payslips', () => {
  const payslip = payslipOf({
    ...ME,
    status: 'ISSUED',
    issuedAt: '2026-12-01T09:00:00.000Z',
    components: [{ id: 'line-1', label: 'Prime', kind: 'EARNING', amount: '100' }],
    grossSalary: '1550.5',
    netSalary: '1550.5',
  });

  it('are read, and never changed', async () => {
    const calls = await openMyFile(
      {
        'GET /api/hr/payslips': () => pageOf(payslip),
        'GET /api/hr/payslips/payslip-1': () => payslip,
      },
      'payslips',
    );
    expect(texts()).toEqual(
      expect.arrayContaining(['Novembre 2026', `Net à payer : ${formatAmount(1550.5)}`]),
    );

    await press('Ouvrir : novembre 2026');

    expect(texts()).toEqual(expect.arrayContaining(['Prime (gain)', 'Émise le 01/12/2026']));
    expect(
      buttonNames().filter((name) =>
        /^(Annuler|Émettre|Ajouter|Retirer|Supprimer|Générer)/.test(name),
      ),
    ).toEqual([]);
    expect(sent(calls)).toEqual([]);
  });

  it('say so while there is none', async () => {
    await openMyFile({ 'GET /api/hr/payslips': () => pageOf() }, 'payslips');

    expect(texts()).toContain("La direction n'en a pas encore émis pour vous.");
  });
});

describe('my contract', () => {
  it('is shown as the direction recorded it', async () => {
    await openMyFile({
      'GET /api/hr/contracts': () => pageOf(contractOf({ ...ME, weeklyHours: null })),
    });

    await press('Contrat');

    expect(texts()).toEqual(
      expect.arrayContaining([
        'CDI',
        'À partir du 01/09/2026',
        `Salaire de base : ${formatAmount(1450.5)}`,
        'Heures par semaine : non précisé',
        'En cours',
      ]),
    );
    expect(buttonNames().some((name) => /^(Modifier|Clôturer|Supprimer)/.test(name))).toBe(false);
  });

  it('is over once its term has come, though nobody closed it', async () => {
    const term = { startDate: '2025-09-01T00:00:00.000Z', endDate: '2026-06-30T00:00:00.000Z' };
    await openMyFile({ 'GET /api/hr/contracts': () => pageOf(contractOf({ ...ME, ...term })) });

    await press('Contrat');

    expect(texts()).toContain('Terminé');
    expect(texts()).not.toContain('En cours');
  });
});
