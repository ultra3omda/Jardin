/** Who rides on a bus line: what is saved, and what is said when a save stops halfway. */
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { AssignStudentsSheet } from '@/components/transport/assign-students-sheet';
import type { BusRoute, CreateTransportAssignmentInput } from '@/lib/api/transport';
import { queryClient } from '@/lib/query-client';
import { empty, installFakeApi, json, networkDown, type FakeApi } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';

jest.setTimeout(60_000);

const LINE: BusRoute = {
  id: 'r1',
  name: 'Ligne Nord',
  departureTime: '07:15',
  status: 'ACTIVE',
  stops: [],
  assignmentCount: 0,
  createdAt: '',
  updatedAt: '',
};
const PUPILS = [
  { id: 'lina', firstName: 'Lina', lastName: 'Trabelsi' },
  { id: 'ali', firstName: 'Ali', lastName: 'Zouari' },
  { id: 'sami', firstName: 'Sami', lastName: 'Gharbi' },
];
const EVERYBODY = ['Lina Trabelsi', 'Ali Zouari', 'Sami Gharbi'];

const SEATS = '/api/transport-assignments';
const SEAT_IDS = ['seat-lina', 'seat-lina-evening', 'seat-ali', 'seat-sami'];

interface Seat {
  id: string;
  studentId: string;
}

/** The seats of the line, as the API keeps them. */
let seats: Seat[];
/** The pupil whose seat cannot be saved for now. */
let stuckOn: string | null;

beforeEach(() => {
  seats = [];
  stuckOn = null;
});
afterEach(() => queryClient.clear());

function takeSeat({ studentId }: CreateTransportAssignmentInput): Response | Promise<Response> {
  if (studentId === stuckOn) return networkDown();
  if (seats.some((seat) => seat.studentId === studentId)) {
    return json(400, { code: 'ASSIGNMENT_ALREADY_EXISTS' });
  }
  const seat = { id: `seat-${studentId}`, studentId };
  seats = [...seats, seat];
  return json(201, seat);
}

function freeSeat(id: string): Response {
  if (!seats.some((seat) => seat.id === id)) return json(404, { code: 'ASSIGNMENT_NOT_FOUND' });
  seats = seats.filter((seat) => seat.id !== id);
  return empty(204);
}

async function openLine(): Promise<{ api: FakeApi; screen: Screen; onClose: jest.Mock }> {
  const api = installFakeApi({
    'GET /api/students/directory': () => json(200, { items: PUPILS, total: PUPILS.length }),
    [`GET ${SEATS}`]: () => json(200, { items: seats, total: seats.length }),
    [`POST ${SEATS}`]: ({ body }) => takeSeat(body as CreateTransportAssignmentInput),
    ...Object.fromEntries(SEAT_IDS.map((id) => [`DELETE ${SEATS}/${id}`, () => freeSeat(id)])),
  });
  const onClose = jest.fn();
  const screen = await render(
    <WithQueries>
      <AssignStudentsSheet route={LINE} onClose={onClose} />
    </WithQueries>,
  );
  return { api, screen, onClose };
}

async function tick(screen: Screen, names: string[]): Promise<void> {
  for (const name of names) await screen.press(name, 'checkbox');
}

it('says how far a save went when it stops halfway, and ends it on the next try', async () => {
  const { api, screen, onClose } = await openLine();
  await tick(screen, EVERYBODY);

  stuckOn = 'ali';
  await screen.press('Enregistrer');
  expect(screen.texts()).toContainEqual(
    expect.stringMatching(/^1 élève sur 3 enregistré\. Ali Zouari : Connexion au serveur/),
  );
  expect(screen.texts()).toContain('3/3');
  expect(onClose).not.toHaveBeenCalled();

  stuckOn = null;
  await screen.press('Enregistrer');
  const asked = api
    .callsTo(`POST ${SEATS}`)
    .map(({ body }) => (body as CreateTransportAssignmentInput).studentId);
  expect(asked).toEqual(['lina', 'ali', 'ali', 'sami']);
  expect(onClose).toHaveBeenCalled();
});

it('says that nothing is saved when it stops at the first pupil', async () => {
  const { screen } = await openLine();
  await tick(screen, EVERYBODY);

  stuckOn = 'lina';
  await screen.press('Enregistrer');
  expect(screen.shows("Rien n'est enregistré. Lina Trabelsi : Connexion au serveur")).toBe(true);
});

it('counts as done what a colleague did in the meantime', async () => {
  seats = [{ id: 'seat-ali', studentId: 'ali' }];
  const { screen, onClose } = await openLine();
  await tick(screen, ['Lina Trabelsi', 'Ali Zouari']);

  seats = [{ id: 'seat-lina', studentId: 'lina' }];
  await screen.press('Enregistrer');
  expect(seats).toEqual([{ id: 'seat-lina', studentId: 'lina' }]);
  expect(onClose).toHaveBeenCalled();
});

it('frees both seats of a pupil who rides in the morning and in the evening', async () => {
  seats = [
    { id: 'seat-lina', studentId: 'lina' },
    { id: 'seat-lina-evening', studentId: 'lina' },
  ];
  const { screen, onClose } = await openLine();
  expect(screen.texts()).toContain('1/3');

  await tick(screen, ['Lina Trabelsi']);
  await screen.press('Enregistrer');
  expect(seats).toEqual([]);
  expect(onClose).toHaveBeenCalled();
});
