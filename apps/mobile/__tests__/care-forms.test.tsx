/** The forms of health, canteen and safety when the server refuses what was typed. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { JSX } from 'react';

import ManageHealthScreen from '@/app/(app)/manage/health';
import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { DrillsTab } from '@/components/security/drills-tab';
import { IncidentsTab } from '@/components/security/incidents-tab';
import { VisitorsTab } from '@/components/security/visitors-tab';
import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

jest.setTimeout(60_000);

const REASON = 'Klasso est très sollicité en ce moment. Réessayez dans un instant.';

interface Form {
  name: string;
  screen: JSX.Element;
  /** What the school has already, by path. */
  school: Record<string, unknown>;
  /** The button that opens the form. */
  opener: string;
  typed: [field: string, text: string];
  send: string;
  route: string;
}

const list = (...items: object[]) => ({ items, total: items.length });
const LINA = { id: 'p1', firstName: 'Lina', lastName: 'Trabelsi', className: 'CP', photoUrl: null };

const FORMS: Form[] = [
  {
    name: 'a health record',
    screen: <ManageHealthScreen />,
    school: {
      '/api/health-records': list({ id: 'hr1', studentId: 'p1', studentName: 'Lina Trabelsi' }),
    },
    opener: 'Modifier le dossier de Lina Trabelsi',
    typed: ['Allergies', 'Arachides'],
    send: 'Enregistrer',
    route: 'PATCH /api/health-records/hr1',
  },
  {
    name: 'a diet',
    screen: <MealPlansSection />,
    school: { '/api/students/directory': list(LINA), '/api/meal-plans': list() },
    opener: 'Lina TrabelsiRégime non défini',
    typed: ['Allergies', 'Arachides'],
    send: 'Enregistrer',
    route: 'POST /api/meal-plans',
  },
  {
    name: 'a menu',
    screen: <MenusSection />,
    school: { '/api/canteen-menus': list(), '/api/canteen/dishes': [] },
    opener: 'Nouveau menu',
    typed: ['Plat', 'Couscous'],
    send: 'Créer',
    route: 'POST /api/canteen-menus',
  },
  {
    name: 'an incident',
    screen: <IncidentsTab />,
    school: { '/api/security-incidents': list() },
    opener: 'Signaler',
    typed: ['Description', 'Portail resté ouvert'],
    send: 'Signaler',
    route: 'POST /api/security-incidents',
  },
  {
    name: 'a drill',
    screen: <DrillsTab />,
    school: { '/api/safety-drills': list() },
    opener: 'Nouvel exercice',
    typed: ['Notes', 'Sirène trop faible dans la cour'],
    send: 'Enregistrer',
    route: 'POST /api/safety-drills',
  },
  {
    name: 'a visit',
    screen: <VisitorsTab />,
    school: { '/api/visitor-logs': list() },
    opener: 'Nouveau visiteur',
    typed: ['Nom du visiteur', 'Mme Gharbi'],
    send: 'Enregistrer',
    route: 'POST /api/visitor-logs',
  },
];

beforeEach(() => openSession(sessionOf({ ...TEACHER, role: 'SCHOOL_ADMIN' }, 'current')));
afterEach(() => endSession(null));

it('sends only what was corrected in a diet: the nurse may have added an allergy meanwhile', async () => {
  const diet = { id: 'mp1', studentId: 'p1', regime: 'VEGETARIAN', allergies: null, notes: null };
  const api = installFakeApi({
    'GET /api/students/directory': () => json(200, list(LINA)),
    'GET /api/meal-plans': () => json(200, list(diet)),
    'PATCH /api/meal-plans/mp1': () => json(200, {}),
  });
  const screen = await render(
    <WithQueries>
      <MealPlansSection />
    </WithQueries>,
  );

  await screen.press('Lina TrabelsiVégétarien');
  await screen.type('Notes', 'Mange peu');
  await screen.pressInDialog('Enregistrer');

  expect(api.callsTo('PATCH /api/meal-plans/mp1').map(({ body }) => body)).toEqual([
    { notes: 'Mange peu' },
  ]);
});

it.each(FORMS)('announces why $name is not saved, and keeps what was typed', async (form) => {
  const [field, text] = form.typed;
  let isBusy = true;
  const reads = Object.entries(form.school).map(([path, content]) => [
    `GET ${path}`,
    () => json(200, content),
  ]);
  const api = installFakeApi({
    ...Object.fromEntries(reads),
    [form.route]: () => (isBusy ? json(503, { code: 'TEMPORARILY_UNAVAILABLE' }) : json(201, {})),
  });
  const screen = await render(<WithQueries>{form.screen}</WithQueries>);
  await screen.press(form.opener);
  await screen.type(field, text);
  await screen.pressInDialog(form.send);

  expect(screen.allByRole('alert', `Erreur : ${REASON}`)).toHaveLength(1);
  expect(screen.field(field).props.value).toBe(text);

  isBusy = false;
  await screen.pressInDialog(form.send);

  expect(api.callsTo(form.route).map(({ body }) => Object.values(body as object))).toEqual([
    expect.arrayContaining([text]),
    expect.arrayContaining([text]),
  ]);
  expect(screen.allByRole('alert')).toEqual([]);
});
