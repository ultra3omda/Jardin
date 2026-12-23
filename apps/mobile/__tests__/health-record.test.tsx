/** The health record of a pupil on a phone: read in an emergency, corrected on the spot. */
import ManageHealthScreen from '@/app/(app)/manage/health';
import { fakeSchoolApi, pupil, pupilRoutes, refuse, signIn } from './support/fake-school-api';
import { close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const RECORD = {
  id: 'hr1',
  studentId: 'p1',
  studentName: 'Lina Trabelsi',
  bloodType: 'O+',
  allergies: 'Arachides',
  chronicConditions: 'Asthme',
  medications: 'Ventoline',
  dietaryRestrictions: 'Sans porc',
  doctorName: 'Dr Ayari',
  doctorPhone: '+216 70 000 001',
  emergencyContactName: 'Sa mère',
  emergencyContactPhone: '+216 20 000 002',
  notes: 'Porte des lunettes',
};

/** The screen of a school with this record, as kept by the API. */
async function openRecords(answers = {}) {
  let kept = RECORD;
  const calls = fakeSchoolApi({
    ...pupilRoutes([pupil('p1', 'Lina', 'Trabelsi'), pupil('p2', 'Omar', 'Ayari')]),
    'GET /api/health-records': () => ({ items: [kept], total: 1 }),
    'POST /api/health-records': () => ({}),
    'PATCH /api/health-records/hr1': (_url: URL, body: unknown) => {
      kept = { ...kept, ...(body as Partial<typeof RECORD>) };
      return kept;
    },
    ...answers,
  });
  await open(<ManageHealthScreen />);
  return calls;
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(close);

it('shows what matters in an emergency, not the allergies alone', async () => {
  await openRecords();

  expect(texts()).toEqual(
    expect.arrayContaining([
      'Lina Trabelsi',
      'Groupe : O+',
      'Allergies : Arachides',
      'Régime alimentaire : Sans porc',
      'Affections : Asthme',
      'Traitements : Ventoline',
      'Urgence : Sa mère, +216 20 000 002',
    ]),
  );
});

it('corrects a record without losing what it said, and can empty a field', async () => {
  const calls = await openRecords();

  await press('Modifier le dossier de Lina Trabelsi');
  await type('Allergies', 'Arachides, lait');
  await type('Traitements', '');
  await press('Enregistrer');

  const { id, studentId, studentName, ...content } = RECORD;
  expect(calls).toContainEqual({
    route: `PATCH /api/health-records/${id}`,
    body: { ...content, allergies: 'Arachides, lait', medications: '' },
  });
  expect(studentId && texts()).toContain(studentName);
  expect(texts()).toContain('Allergies : Arachides, lait');
  expect(texts().join()).not.toContain('Traitements');
});

it('keeps what was typed and says why when the correction is refused', async () => {
  let isDown = true;
  const calls = await openRecords({
    'PATCH /api/health-records/hr1': () => (isDown ? refuse(503) : RECORD),
  });

  await press('Modifier le dossier de Lina Trabelsi');
  await type('Allergies', 'Lait');
  await press('Enregistrer');
  expect(texts().join()).toContain('Erreur : ');

  isDown = false;
  await press('Enregistrer');
  const sent = calls.filter(({ route }) => route.startsWith('PATCH'));
  expect(sent.map(({ body }) => body)).toEqual([
    expect.objectContaining({ allergies: 'Lait' }),
    expect.objectContaining({ allergies: 'Lait' }),
  ]);
  expect(texts().join()).not.toContain('Erreur : ');
});

it('tells the kitchen the diet of a pupil who gets a first record', async () => {
  const calls = await openRecords();

  await press('Nouveau dossier');
  await press('Élève.');
  await press('Ayari Omar');
  await type('Régime alimentaire', 'Végétarien');
  await press('Enregistrer');

  expect(calls).toContainEqual({
    route: 'POST /api/health-records',
    body: { studentId: 'p2', dietaryRestrictions: 'Végétarien' },
  });
});
