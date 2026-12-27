/** Health records, menus, visitors, incidents and drills: long lists read on a phone. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));

import type { JSX } from 'react';

import { ofName } from '@ecole-saas/shared';
import ManageCanteenScreen from '@/app/(app)/manage/canteen';
import ManageHealthScreen from '@/app/(app)/manage/health';
import { DrillsTab } from '@/components/security/drills-tab';
import { IncidentsTab } from '@/components/security/incidents-tab';
import { VisitorsTab } from '@/components/security/visitors-tab';
import { visit } from '@/lib/test-utils/expo-router-mock';
import { fakeRegister, until } from './support/fake-register';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

// The part of a screen that is shown is in its address: each test opens the screen afresh.
beforeEach(() => visit('/manage/canteen'));

const AT = '2026-12-02T08:30:00.000Z';

interface Register {
  name: string;
  path: string;
  screen: JSX.Element;
  /** The part of the screen to open first. */
  tab?: string;
  row: (id: string, who: string) => { id: string } & Record<string, unknown>;
  counted: [one: string, many: string];
  /** The search field, for the lists that have one. */
  search?: string;
  /** The button that removes the entry of someone. */
  remove?: (who: string) => string;
  /** What the question says is lost. */
  lost?: string;
}

const REGISTERS: Register[] = [
  {
    name: 'health records',
    path: '/api/health-records',
    screen: <ManageHealthScreen />,
    row: (id, studentName) => ({ id, studentId: `s-${id}`, studentName, allergies: 'Lait' }),
    counted: ['dossier', 'dossiers'],
    search: 'Rechercher un élève',
    remove: (who) => `Supprimer le dossier ${ofName(who)}`,
    lost: "Ses allergies, ses traitements et ses contacts d'urgence ne seront plus visibles",
  },
  {
    name: 'visitors',
    path: '/api/visitor-logs',
    screen: <VisitorsTab />,
    row: (id, visitorName) => ({ id, visitorName, reason: null, checkInAt: AT, checkOutAt: null }),
    counted: ['visite', 'visites'],
    search: 'Rechercher un visiteur',
    remove: (who) => `Supprimer : ${who}`,
    lost: 'disparaîtra du registre des visiteurs',
  },
  {
    name: 'security incidents',
    path: '/api/security-incidents',
    screen: <IncidentsTab />,
    row: (id, description) => ({
      id,
      type: 'THEFT',
      severity: 'LOW',
      location: null,
      occurredAt: AT,
      description,
      status: 'OPEN',
    }),
    counted: ['incident', 'incidents'],
    search: 'Rechercher un incident',
    remove: () => 'Supprimer : Vol',
    lost: 'disparaîtra du registre de sécurité',
  },
  {
    name: 'safety drills',
    path: '/api/safety-drills',
    screen: <DrillsTab />,
    row: (id, notes) => ({ id, type: 'FIRE', conductedAt: AT, durationMin: 5, notes }),
    counted: ['exercice', 'exercices'],
    remove: () => 'Supprimer : Incendie',
    lost: 'disparaîtra du registre de sécurité',
  },
  {
    name: 'menus',
    path: '/api/canteen-menus',
    screen: <ManageCanteenScreen />,
    tab: 'Menus',
    row: (id, main) => ({ id, date: '2026-12-02', main, dishes: [], allergens: [] }),
    counted: ['menu', 'menus'],
    remove: () => 'Supprimer le menu du mercredi 2 décembre',
    lost: 'Les réservations de ce jour sont gardées',
  },
];
const SEARCHED = REGISTERS.filter(({ search }) => search);
const REMOVABLE = REGISTERS.filter(({ remove }) => remove);

/** So many entries, the last one about Ali Zouari. */
function entries({ row }: Register, count: number) {
  return Array.from({ length: count }, (_, i) =>
    row(`r${i}`, i === count - 1 ? 'Ali Zouari' : `Lina Ben ${i}`),
  );
}

async function openRegister(register: Register, count: number, others = {}) {
  const { path, screen, tab } = register;
  const nameOf = (row: object) => Object.values(row).join(' ');
  const calls = fakeSchoolApi({
    ...fakeRegister(path, entries(register, count), nameOf),
    ...others,
  });
  await open(screen);
  if (tab) await press(tab);
  return calls;
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(close);

it.each(REGISTERS)(
  'the list of $name says how many there are, and shows the next ones on demand',
  async (register) => {
    const [, many] = register.counted;
    await openRegister(register, 60);

    expect(texts()).toContain(`25 sur 60 ${many}`);
    await press('Afficher la suite');
    expect(texts()).toContain(`50 sur 60 ${many}`);
    await press('Afficher la suite');
    expect(texts()).toContain(`60 ${many}`);
    expect(texts()).not.toContain('Afficher la suite');
  },
);

it.each(SEARCHED)('the list of $name finds an entry of the last page', async (register) => {
  const [one] = register.counted;
  await openRegister(register, 60);
  expect(texts()).not.toContain('Ali Zouari');

  await type(register.search!, 'zouari');
  await until(() => texts().includes('Ali Zouari'));
  expect(texts()).toContain(`1 ${one}`);

  await type(register.search!, 'nobody');
  await until(() => texts().includes('Aucun résultat pour « nobody »'));
});

it('keeps the entries on screen when the next ones do not load', async () => {
  const [records] = REGISTERS as [Register];
  let isDown = false;
  const answers = fakeRegister(records.path, entries(records, 60));
  const list = answers[`GET ${records.path}`] as (url: URL) => unknown;
  await openRegister(records, 60, {
    [`GET ${records.path}`]: (url: URL) => (isDown ? refuse(503) : list(url)),
  });

  isDown = true;
  await press('Afficher la suite');
  expect(texts()).toContain("La suite n'a pas pu être chargée.");
  expect(texts()).toContain('25 sur 60 dossiers');

  isDown = false;
  await press('Afficher la suite');
  expect(texts()).toContain('50 sur 60 dossiers');
});

it.each(REMOVABLE)(
  'the list of $name asks before it removes an entry, and says what is lost',
  async (register) => {
    const [one] = register.counted;
    const calls = await openRegister(register, 2);
    const removals = () => calls.filter(({ route }) => route.startsWith('DELETE'));

    await press(register.remove!('Ali Zouari'));
    expect(texts().join()).toContain(register.lost);
    expect(removals()).toEqual([]);

    await press('Supprimer');
    expect(removals()).toEqual([{ route: `DELETE ${register.path}/r1`, body: undefined }]);
    expect(texts()).toContain(`1 ${one}`);
  },
);

it.each(REMOVABLE)(
  'the list of $name says that an entry is still there when it could not be removed',
  async (register) => {
    const [, many] = register.counted;
    await openRegister(register, 2, {
      [`DELETE ${register.path}/r1`]: () => refuse(503),
    });

    await press(register.remove!('Ali Zouari'));
    await press('Supprimer');
    expect(texts().join()).toContain("Rien n'est supprimé.");
    expect(texts()).toContain(`2 ${many}`);
  },
);

it('says that an incident is still open when it could not be marked as resolved', async () => {
  const incidents = REGISTERS.find(({ name }) => name === 'security incidents') as Register;
  let isDown = true;
  await openRegister(incidents, 1, {
    [`POST ${incidents.path}/r0/resolve`]: () => (isDown ? refuse(503) : {}),
  });

  await press('Marquer résolu : Vol');
  await press('Marquer résolu');
  expect(texts().join()).toContain("L'incident reste ouvert.");

  isDown = false;
  await press('Marquer résolu');
  expect(texts().join()).not.toContain("L'incident reste ouvert.");
});
