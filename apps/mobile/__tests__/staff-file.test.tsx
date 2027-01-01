/** The staff file on the phone of the direction: contracts and leave. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import StaffFileScreen from '@/app/(app)/manage/hr';
import type { EmploymentContract, LeaveRequest, LeaveStatus, LeaveType } from '@/lib/api/hr';
import { formatAmount } from '@/lib/school/money';
import { visit } from '@/lib/test-utils/expo-router-mock';

import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import {
  buttonNames,
  close,
  disabledAmong,
  open,
  press,
  pressTwice,
  RENDER_TIMEOUT_MS,
  texts,
  type,
} from './support/screen';
import { contractOf, leaveOf, pageOf, STAFF_ROUTES } from './support/staff-file';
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

function openWith(routes: Routes, tab?: string) {
  const calls = fakeSchoolApi({ ...STAFF_ROUTES, ...routes });
  visit('/manage/hr', tab ? { tab } : {});
  return open(<StaffFileScreen />).then(() => calls);
}

const openContracts = (contracts: EmploymentContract[], routes: Routes = {}) =>
  openWith({ 'GET /api/hr/contracts': () => pageOf(...contracts), ...routes });

const openLeaves = (leaves: LeaveRequest[], routes: Routes = {}) =>
  openWith({ 'GET /api/hr/leaves': () => pageOf(...leaves), ...routes }, 'leaves');

/** What was sent to change something. */
const sent = (calls: Awaited<ReturnType<typeof openWith>>) =>
  calls.filter(({ route }) => !route.startsWith('GET '));

const said = () => texts().join(' | ');

beforeEach(() => {
  itIs('2026-12-23T09:00:00Z');
  signIn('SCHOOL_ADMIN');
});
afterEach(async () => {
  await close();
  jest.useRealTimers();
});

describe('the contracts', () => {
  it('say who, how much with the millimes, and since when', async () => {
    await openContracts([
      contractOf(),
      contractOf({
        id: 'contract-2',
        employeeName: 'Hédi Mansour',
        employeeActive: false,
        type: 'CDD',
        status: 'ENDED',
        endDate: '2026-10-15T00:00:00.000Z',
        weeklyHours: null,
      }),
    ]);

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Sonia Ayari',
        'CDI, à partir du 01/09/2026',
        `Salaire de base : ${formatAmount(1450.5)}`,
        '35 heures par semaine',
        'En cours',
        'Hédi Mansour (compte désactivé)',
        'CDD, du 01/09/2026 au 15/10/2026',
        'Terminé',
      ]),
    );
  });

  it('say where they stand today, and only one that runs can be closed', async () => {
    await openContracts([
      // Its last day is worked.
      contractOf({ endDate: '2026-12-23T00:00:00.000Z' }),
      // Nobody closed it when its term came.
      contractOf({
        id: 'contract-2',
        employeeName: 'Karim Jebali',
        endDate: '2026-12-22T00:00:00.000Z',
      }),
      contractOf({
        id: 'contract-3',
        employeeName: 'Nour Mansour',
        startDate: '2027-01-04T00:00:00.000Z',
      }),
    ]);

    const standings = texts().filter((text) => /^(En cours|Terminé|À venir)$/.test(text));
    expect(standings).toEqual(['En cours', 'Terminé', 'À venir']);
    expect(offeredOnce().filter((name) => name.startsWith('Clôturer : '))).toEqual([
      'Clôturer : Sonia Ayari, CDI, du 01/09/2026 au 23/12/2026',
    ]);
  });

  it('of a kind that is newer than the app show its code', async () => {
    await openContracts([contractOf({ type: 'APPRENTI' as EmploymentContract['type'] })]);

    expect(texts()).toContain('APPRENTI, à partir du 01/09/2026');
    await press('Supprimer : Sonia Ayari');
    expect(said()).toContain('Sonia Ayari, APPRENTI. À réserver à un contrat saisi par erreur.');
  });

  it('are said not to be there when they cannot be read, and are asked for again', async () => {
    let isDown = true;
    await openWith({
      'GET /api/hr/contracts': () => (isDown ? refuse(500) : pageOf(contractOf())),
    });
    expect(texts()).toContain('Impossible de charger les contrats.');

    isDown = false;
    await press('Réessayer');

    expect(texts()).toContain('Sonia Ayari');
  });

  it('are created from days and an amount in millimes', async () => {
    const calls = await openContracts([], { 'POST /api/hr/contracts': () => contractOf() });

    await press('Nouveau contrat');
    await press('Employé.');
    await press('Karim Jebali');
    await type('Salaire de base (TND)', '980,250');
    await type('Début', '2027-01-04');
    await type('Heures par semaine', '40');
    await press('Créer le contrat');

    expect(sent(calls)).toEqual([
      {
        route: 'POST /api/hr/contracts',
        body: {
          userId: 'karim',
          type: 'CDI',
          startDate: '2027-01-04',
          endDate: null,
          payBasis: 'MONTHLY',
          baseSalary: 980.25,
          weeklyHours: 40,
          fixedTermReason: null,
          trialEndDate: null,
          trialRenewedUntil: null,
          notes: null,
        },
      },
    ]);
    expect(texts()).not.toContain('Créer le contrat');
  });

  it('are created once, even when the button is pressed twice in a row', async () => {
    const calls = await openContracts([], { 'POST /api/hr/contracts': () => contractOf() });

    await press('Nouveau contrat');
    await press('Employé.');
    await press('Sonia Ayari');
    await type('Salaire de base (TND)', '0');
    await type('Début', '2027-01-04');
    await pressTwice('Créer le contrat');

    expect(sent(calls)).toHaveLength(1);
  });

  it('say that the employees are missing when they cannot be read', async () => {
    let isDown = true;
    await openContracts([], {
      'GET /api/users/staff': () => (isDown ? refuse(500) : STAFF_ROUTES['GET /api/users/staff']()),
    });
    await press('Nouveau contrat');
    expect(texts()).toContain('Impossible de charger les employés.');

    isDown = false;
    await press('Réessayer');
    await press('Employé.');

    expect(buttonNames()).toEqual(expect.arrayContaining(['Sonia Ayari', 'Karim Jebali']));
  });

  it('offer nobody who has left', async () => {
    await openContracts([]);

    await press('Nouveau contrat');
    await press('Employé.');

    expect(buttonNames()).toEqual(expect.arrayContaining(['Sonia Ayari', 'Karim Jebali']));
    expect(buttonNames()).not.toContain('Hédi Mansour');
  });

  it('are not sent while something is missing or impossible', async () => {
    const calls = await openContracts([]);
    await press('Nouveau contrat');

    await press('Créer le contrat');
    expect(texts()).toEqual(
      expect.arrayContaining([
        'Choisissez un employé.',
        'Indiquez le salaire de base.',
        'Écrivez la date ainsi : 2026-10-15',
      ]),
    );

    await type('Salaire de base (TND)', '980.2505');
    await type('Début', '2027-01-04');
    await type('Fin', '2026-12-31');
    await type('Heures par semaine', '90');
    await press('Créer le contrat');
    expect(texts()).toEqual(
      expect.arrayContaining([
        'Un montant a trois décimales au plus.',
        'La date de fin ne peut pas être avant la date de début.',
        'Entre 1 et 80 heures.',
      ]),
    );
    expect(sent(calls)).toEqual([]);
  });

  it('for a fixed term have an end, which others may do without', async () => {
    const calls = await openContracts([], { 'POST /api/hr/contracts': () => contractOf() });
    await press('Nouveau contrat');
    await press('Employé.');
    await press('Karim Jebali');
    await type('Salaire de base (TND)', '980');
    await type('Début', '٢٠٢٧-٠١-٠٤');
    expect(texts()).toContain("Laissez vide si le contrat n'a pas de fin.");

    await press('Type de contrat.');
    await press('CDD');
    expect(texts()).not.toContain("Laissez vide si le contrat n'a pas de fin.");
    await press('Créer le contrat');
    expect(texts()).toContain('Un contrat à durée déterminée a une date de fin. Indiquez-la.');
    expect(sent(calls)).toEqual([]);

    await type('Fin', '٢٠٢٧-٠٦-٣٠');
    await press('Motif de la durée déterminée.');
    await press('Travail saisonnier, ou qui par nature exclut un CDI');
    await press('Créer le contrat');
    expect(sent(calls)[0]?.body).toMatchObject({
      type: 'CDD',
      startDate: '2027-01-04',
      endDate: '2027-06-30',
      fixedTermReason: 'SEASONAL',
    });
  });

  it('for a fixed term written without an end can have the rest corrected', async () => {
    const calls = await openContracts([contractOf({ type: 'CDD' })], {
      'PATCH /api/hr/contracts/contract-1': () => contractOf({ type: 'CDD' }),
    });

    await press('Modifier : Sonia Ayari');
    await type('Heures par semaine', '20');
    await press('Enregistrer');

    expect(sent(calls).map(({ body }) => body)).toEqual([{ weeklyHours: 20 }]);
  });

  it('say what correcting a salary does, and how to date a raise', async () => {
    await openContracts([contractOf()]);
    await press('Nouveau contrat');
    expect(said()).not.toContain('Pour une augmentation');
    await press('Annuler');

    await press('Modifier : Sonia Ayari');

    expect(said()).toMatch(
      /depuis le début du contrat.*« Changer le salaire ».*même en brouillon, garde son salaire/,
    );
  });

  it('say which refusal it is when somebody has another one on these days', async () => {
    await openContracts([contractOf()], {
      'PATCH /api/hr/contracts/contract-1': () => refuse(409, { code: 'CONTRACT_OVERLAP' }),
    });

    await press('Modifier : Sonia Ayari');
    await type('Début', '2026-08-01');
    await press('Enregistrer');

    expect(said()).toContain('Cette personne a déjà un contrat sur ces dates.');
  });

  it('keep what was typed when the school refuses, with the reason', async () => {
    await openContracts([contractOf()], {
      'PATCH /api/hr/contracts/contract-1': () => refuse(404, { code: 'CONTRACT_NOT_FOUND' }),
    });

    await press('Modifier : Sonia Ayari');
    await type('Salaire au début du contrat (TND)', '1500');
    await press('Enregistrer');

    expect(said()).toContain('Ce contrat est introuvable.');
    expect(buttonNames()).toContain('Enregistrer');
  });

  it('are corrected on what changed only: an end that is emptied goes away', async () => {
    const calls = await openContracts(
      [contractOf({ type: 'VACATAIRE', endDate: '2027-06-30T00:00:00.000Z' })],
      { 'PATCH /api/hr/contracts/contract-1': () => contractOf() },
    );

    await press('Modifier : Sonia Ayari');
    await type('Salaire au début du contrat (TND)', '1500.750');
    await type('Fin', '');
    await press('Enregistrer');

    expect(sent(calls)).toEqual([
      {
        route: 'PATCH /api/hr/contracts/contract-1',
        body: { baseSalary: 1500.75, endDate: null },
      },
    ]);
  });

  it('run again once the end of one that is over is moved, as the form says', async () => {
    const over = contractOf({ status: 'ENDED', endDate: '2026-10-15T00:00:00.000Z' });
    const calls = await openContracts([over], {
      'PATCH /api/hr/contracts/contract-1': () => contractOf(),
    });

    await press('Modifier : Sonia Ayari');
    expect(said()).toContain(
      "Ce contrat est terminé. Il reprend si vous mettez une fin à venir, ou si vous l'effacez.",
    );
    await type('Fin', '2027-01-10');
    await press('Enregistrer');

    expect(sent(calls)).toEqual([
      { route: 'PATCH /api/hr/contracts/contract-1', body: { endDate: '2027-01-10' } },
    ]);
  });

  it('end or go away only once it is confirmed', async () => {
    const calls = await openContracts([contractOf()], {
      'POST /api/hr/contracts/contract-1/end': () => contractOf({ status: 'ENDED' }),
      'DELETE /api/hr/contracts/contract-1': () => null,
    });

    await press('Clôturer : Sonia Ayari');
    expect(said()).toContain('Le mois de ce jour reste payé à partir de ce contrat');
    await press('Annuler');
    await press('Supprimer : Sonia Ayari');
    await press('Annuler');
    expect(sent(calls)).toEqual([]);

    await press('Clôturer : Sonia Ayari');
    await press('Motif de la fin.');
    await press('Démission');
    await press('Clôturer');
    await press('Supprimer : Sonia Ayari');
    await press('Supprimer');

    expect(sent(calls).map(({ route }) => route)).toEqual([
      'POST /api/hr/contracts/contract-1/end',
      'DELETE /api/hr/contracts/contract-1',
    ]);
  });
});

describe('the salary of a contract', () => {
  const NOVEMBER = { id: 's1', effectiveOn: '2026-11-01', baseSalary: '1500' };
  const MARCH = { id: 's2', effectiveOn: '2027-03-01', baseSalary: '1600.75' };
  const raised = contractOf({ salarySteps: [NOVEMBER, MARCH] });
  const STEPS = '/api/hr/contracts/contract-1/salary-steps';

  it('is the one of today, with its day and the next one', async () => {
    await openContracts([raised]);

    expect(texts()).toEqual(
      expect.arrayContaining([
        `Salaire de base : ${formatAmount(1500)}, depuis le 01/11/2026`,
        `${formatAmount(1600.75)} dès le 01/03/2027`,
      ]),
    );
  });

  it('changes from a day on, under what was paid before', async () => {
    const calls = await openContracts([raised], { [`POST ${STEPS}`]: () => raised });

    await press('Changer le salaire : Sonia Ayari');
    const written = texts();
    expect(written[written.indexOf('Au début du contrat') + 1]).toBe(formatAmount(1450.5));
    expect(written[written.indexOf('À partir du 01/11/2026') + 1]).toBe(formatAmount(1500));
    await type('Nouveau salaire de base (TND)', '1550,750');
    await type('À compter du', '2027-01-01');
    await press('Enregistrer');

    expect(sent(calls)).toEqual([
      { route: `POST ${STEPS}`, body: { baseSalary: 1550.75, effectiveOn: '2027-01-01' } },
    ]);
    expect(buttonNames()).not.toContain('Enregistrer');
  });

  it('is not changed without an amount, nor on a day out of the contract', async () => {
    const calls = await openContracts([raised]);
    await press('Changer le salaire : Sonia Ayari');

    await press('Enregistrer');
    expect(said()).toContain('Indiquez le salaire de base.');

    await type('Nouveau salaire de base (TND)', '1550');
    await type('À compter du', '2026-09-01');
    await press('Enregistrer');
    expect(said()).toContain("Ce jour n'est pas dans le contrat.");
    expect(sent(calls)).toEqual([]);
  });

  it('goes back to the one before when a change is removed', async () => {
    const calls = await openContracts([raised], { [`DELETE ${STEPS}/s2`]: () => ({}) });
    await press('Changer le salaire : Sonia Ayari');

    await press('Retirer : à partir du 01/03/2027');

    expect(sent(calls).map(({ route }) => route)).toEqual([`DELETE ${STEPS}/s2`]);
    expect(texts()).not.toContain('À partir du 01/03/2027');
    expect(texts()).toContain('À partir du 01/11/2026');
  });

  it('says why a change was not removed', async () => {
    await openContracts([raised], {
      [`DELETE ${STEPS}/s1`]: () => refuse(404, { code: 'SALARY_CHANGE_NOT_FOUND' }),
    });
    await press('Changer le salaire : Sonia Ayari');

    await press('Retirer : à partir du 01/11/2026');

    expect(said()).toMatch(/n'est pas retiré\..*n'existe pas ou a été retiré/);
    expect(texts()).toContain('À partir du 01/11/2026');
  });
});

describe('the leave of the staff', () => {
  const BALANCE = {
    userId: 'sonia',
    year: 2027,
    allowanceDays: 21,
    takenDays: 5,
    remainingDays: 16,
  };

  it('says what is asked, why, and what was answered', async () => {
    await openLeaves([
      leaveOf({ reason: 'Mariage' }),
      leaveOf({
        id: 'leave-2',
        employeeName: 'Karim Jebali',
        type: 'SICK',
        status: 'REJECTED',
        endDate: '2027-01-04T00:00:00.000Z',
        days: 1,
        reviewNote: 'Certificat manquant',
      }),
    ]);

    expect(texts()).toEqual(
      expect.arrayContaining([
        'Sonia Ayari',
        'En attente',
        'Congé payé, du 04/01/2027 au 06/01/2027 (3 jours)',
        'Motif : Mariage',
        'Karim Jebali',
        'Refusé',
        'Congé maladie, le 04/01/2027 (1 jour)',
        'Réponse : Certificat manquant',
      ]),
    );
    // Nothing is left to decide about the second one.
    expect(buttonNames().filter((name) => name.includes('Karim'))).toEqual([]);
  });

  it('of a kind or a status that is newer than the app shows its code, and is left alone', async () => {
    await openLeaves([
      leaveOf({ type: 'TRAINING' as LeaveType, status: 'ON_HOLD' as LeaveStatus }),
      leaveOf({ id: 'leave-2', employeeName: 'Karim Jebali' }),
    ]);

    expect(texts()).toEqual(
      expect.arrayContaining(['ON_HOLD', 'TRAINING, du 04/01/2027 au 06/01/2027 (3 jours)']),
    );
    expect(buttonNames().filter((name) => name.includes('Sonia'))).toEqual([]);
    expect(offeredOnce().filter((name) => name.includes('Karim'))).toEqual([
      'Approuver : Karim Jebali, du 04/01/2027 au 06/01/2027',
      'Refuser : Karim Jebali, du 04/01/2027 au 06/01/2027',
      'Annuler : Karim Jebali, du 04/01/2027 au 06/01/2027',
    ]);
  });

  it('can be narrowed to what waits for an answer', async () => {
    const asked: (string | null)[] = [];
    await openLeaves([], {
      'GET /api/hr/leaves': ({ searchParams }) => {
        asked.push(searchParams.get('status'));
        return pageOf(...(searchParams.get('status') ? [] : [leaveOf()]));
      },
    });

    await press('Statut.');
    await press('En attente');

    expect(asked).toEqual([null, 'PENDING']);
    expect(texts()).toContain('Aucune demande avec le statut « En attente »');
  });

  it('is approved knowing what is left in the year of the leave', async () => {
    const years: (string | null)[] = [];
    const calls = await openLeaves([leaveOf()], {
      'GET /api/hr/leaves/balance': ({ searchParams }) => {
        years.push(searchParams.get('year'));
        return BALANCE;
      },
      'POST /api/hr/leaves/leave-1/review': () => leaveOf({ status: 'APPROVED' }),
    });

    await press('Approuver : Sonia Ayari');
    expect(years).toEqual(['2027']);
    expect(said()).toContain('Congés payés en 2027 : 5 jours pris sur 21, il en reste 16.');
    await press('Approuver');

    expect(sent(calls)).toEqual([
      { route: 'POST /api/hr/leaves/leave-1/review', body: { status: 'APPROVED' } },
    ]);
  });

  it('is approved knowing that what is left could not be read', async () => {
    await openLeaves([leaveOf()], { 'GET /api/hr/leaves/balance': () => refuse(500) });

    await press('Approuver : Sonia Ayari');

    expect(said()).toContain("Le solde de ses congés n'a pas pu être lu.");
  });

  it('is approved without a word of the paid leave when it is of another kind', async () => {
    const sick = leaveOf({ id: 'leave-2', type: 'SICK', employeeName: 'Sonia A.' });
    await openLeaves([leaveOf(), sick], { 'GET /api/hr/leaves/balance': () => BALANCE });
    await press('Approuver : Sonia Ayari');
    expect(said()).toContain('Congés payés en 2027');
    await press('Annuler');

    await press('Approuver : Sonia A.');

    expect(said()).toContain('Congé maladie du 04/01/2027 au 06/01/2027, pour Sonia A.');
    expect(said()).not.toContain('Congés payés');
  });

  it('is refused with a reason that the employee reads', async () => {
    const calls = await openLeaves([leaveOf()], {
      'POST /api/hr/leaves/leave-1/review': () => leaveOf({ status: 'REJECTED' }),
    });

    await press('Refuser : Sonia Ayari');
    expect(texts()).toContain('Refuser ce congé ?');
    await press('Refuser');
    expect(texts()).toContain('Donnez le motif.');
    expect(sent(calls)).toEqual([]);

    await type('Motif du refus', '  Trop d’absents cette semaine ');
    await press('Refuser');

    expect(sent(calls)).toEqual([
      {
        route: 'POST /api/hr/leaves/leave-1/review',
        body: { status: 'REJECTED', reviewNote: 'Trop d’absents cette semaine' },
      },
    ]);
  });

  it('is only cancelled once it was accepted', async () => {
    const calls = await openLeaves([leaveOf({ status: 'APPROVED' })], {
      'DELETE /api/hr/leaves/leave-1': () => null,
    });
    expect(buttonNames()).not.toContain('Approuver : Sonia Ayari, du 04/01/2027 au 06/01/2027');

    await press('Annuler : Sonia Ayari');
    expect(said()).toContain('Sonia Ayari reçoit une notification.');
    await press('Annuler le congé');

    expect(sent(calls).map(({ route }) => route)).toEqual(['DELETE /api/hr/leaves/leave-1']);
  });

  it('tells nobody when they cancel their own, or to whoever reads nothing here', async () => {
    const mine = { userId: 'user-SCHOOL_ADMIN', employeeName: 'Test Direction' };
    await openLeaves([
      leaveOf({ ...mine, status: 'APPROVED' }),
      leaveOf({ id: 'leave-2', employeeName: 'Hédi Mansour', employeeActive: false }),
      leaveOf({ id: 'leave-3', employeeName: 'Zohra Ben Amor', employeeHasAccess: false }),
    ]);

    await press('Annuler : Test Direction');
    expect(said()).not.toContain('reçoit une notification');
    await press('Retour');
    await press('Annuler : Hédi Mansour');
    expect(said()).not.toContain('reçoit une notification');
    await press('Retour');

    await press('Refuser : Hédi Mansour');
    expect(said()).not.toContain('lira le motif');
    await press('Fermer');

    await press('Annuler : Zohra Ben Amor');
    expect(said()).not.toContain('reçoit une notification');
    await press('Retour');
    await press('Refuser : Zohra Ben Amor');
    expect(said()).not.toContain('lira le motif');
  });

  it('of oneself is answered by somebody else', async () => {
    await openLeaves([leaveOf({ userId: 'user-SCHOOL_ADMIN', employeeName: 'Test Direction' })]);

    expect(texts()).toContain('Une autre personne de la direction doit y répondre.');
    expect(buttonNames().some((name) => name.startsWith('Approuver'))).toBe(false);
    expect(buttonNames().some((name) => name.startsWith('Annuler :'))).toBe(true);
  });

  it('is written for somebody who told the direction', async () => {
    const calls = await openLeaves([], {
      'GET /api/hr/leaves/balance': () => BALANCE,
      'POST /api/hr/leaves': () => leaveOf(),
    });

    await press('Demander un congé');
    expect(said()).not.toContain('Congés payés en');
    await press('Pour.');
    await press('Karim Jebali');
    expect(said()).toContain('Congés payés en');
    await type('Début', '2027-01-04');
    await type('Fin', '2027-01-06');
    await type('Motif', 'Rendez-vous médical');
    await press('Envoyer la demande');

    expect(sent(calls)).toEqual([
      {
        route: 'POST /api/hr/leaves',
        body: {
          userId: 'karim',
          type: 'PAID',
          startDate: '2027-01-04',
          endDate: '2027-01-06',
          reason: 'Rendez-vous médical',
        },
      },
    ]);
  });

  it('opens for nobody, and does not leave before somebody is chosen', async () => {
    const calls = await openLeaves([], {
      'GET /api/hr/leaves/balance': () => BALANCE,
      'POST /api/hr/leaves': () => leaveOf(),
    });
    await press('Demander un congé');
    expect(buttonNames()).toContain('Pour. Choisir…');
    await type('Début', '٢٠٢٧-٠١-٠٤');
    await type('Fin', '٢٠٢٧-٠١-٠٦');

    await press('Envoyer la demande');
    expect(texts()).toContain('Choisissez un employé.');
    expect(sent(calls)).toEqual([]);

    await press('Pour.');
    await press('Moi-même');
    await press('Envoyer la demande');
    expect(sent(calls).map(({ body }) => body)).toEqual([
      {
        userId: 'user-SCHOOL_ADMIN',
        type: 'PAID',
        startDate: '2027-01-04',
        endDate: '2027-01-06',
      },
    ]);
  });

  it('does not leave while the employees could not be read', async () => {
    let isDown = true;
    await openLeaves([], {
      'GET /api/hr/leaves/balance': () => BALANCE,
      'GET /api/users/staff': () => (isDown ? refuse(500) : STAFF_ROUTES['GET /api/users/staff']()),
    });
    await press('Demander un congé');
    expect(texts()).toContain('Impossible de charger les employés.');
    expect(disabledAmong('Envoyer la demande')).toEqual(['Envoyer la demande']);

    isDown = false;
    await press('Réessayer');
    expect(disabledAmong('Envoyer la demande')).toEqual([]);
  });
});
