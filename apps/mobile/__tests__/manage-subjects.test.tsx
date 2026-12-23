import ManageSubjectsScreen from '@/app/(app)/manage/subjects';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { buttonNames, close, open, press, RENDER_TIMEOUT_MS, texts, type } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const subject = (id: string, name: string, coefficient: number, isUsed: boolean) => ({
  id,
  name,
  emoji: null,
  coefficient,
  levels: [],
  archivedAt: null,
  isUsed,
  createdAt: '2026-09-01T08:00:00.000Z',
  updatedAt: '2026-09-01T08:00:00.000Z',
});

/** A school where Maths already has marks and Dessin is not used yet. */
async function openSubjects(routes: Parameters<typeof fakeSchoolApi>[0] = {}) {
  let subjects = [subject('maths', 'Maths', 2.5, true), subject('dessin', 'Dessin', 1, false)];
  const without = (id: string) => {
    subjects = subjects.filter((one) => one.id !== id);
    return {};
  };
  const calls = fakeSchoolApi({
    'GET /api/subjects': () => ({ items: subjects, total: subjects.length }),
    'PATCH /api/subjects/maths': () => without('maths'),
    'DELETE /api/subjects/dessin': () => without('dessin'),
    ...routes,
  });
  await open(<ManageSubjectsScreen />);
  return { sent: () => calls.filter(({ route }) => !route.startsWith('GET')) };
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(close);

describe('The subjects of the school', () => {
  it('are deleted when nothing uses them, archived otherwise', async () => {
    const { sent } = await openSubjects();
    expect(buttonNames()).toEqual(expect.arrayContaining(['Archiver Maths', 'Supprimer Dessin']));
    expect(buttonNames()).not.toContain('Supprimer Maths');

    await press('Archiver Maths');
    expect(texts()).toContain('Archiver « Maths » ?');
    expect(texts().join(' ')).toContain('Ses notes sont gardées');
    await press('Archiver');
    expect(sent()).toEqual([{ route: 'PATCH /api/subjects/maths', body: { archived: true } }]);
    expect(texts()).not.toContain('Maths');

    await press('Supprimer Dessin');
    await press('Supprimer');
    expect(sent().at(-1)).toMatchObject({ route: 'DELETE /api/subjects/dessin' });
    expect(texts()).not.toContain('Dessin');
  });

  it('stay in the list, and say why, when one cannot be archived', async () => {
    await openSubjects({ 'PATCH /api/subjects/maths': () => refuse(503) });

    await press('Archiver Maths');
    await press('Archiver');

    expect(texts().join(' ')).toMatch(/Rien n'est archivé\. Le serveur ne répond pas/);
    expect(texts()).toContain('Maths');
  });

  it('show and take a coefficient as it is written in French', async () => {
    const { sent } = await openSubjects({ 'PATCH /api/subjects/maths': () => ({}) });
    expect(texts()).toContain('coef. 2,5');

    await press('Modifier Maths');
    await type('Coefficient', '1,5');
    await press('Enregistrer');

    expect(sent()).toMatchObject([{ body: { name: 'Maths', coefficient: 1.5 } }]);
  });

  it('refuse a coefficient that is not one, instead of saving 1', async () => {
    const { sent } = await openSubjects();

    await press('Modifier Maths');
    await type('Coefficient', '');
    await press('Enregistrer');

    expect(texts()).toContain('Tapez un nombre de 1 à 10, par exemple 1,5.');
    expect(sent()).toEqual([]);
  });

  it('can be loaded again after a failure', async () => {
    let isDown = true;
    await openSubjects({
      'GET /api/subjects': () =>
        isDown ? refuse(503) : { items: [subject('maths', 'Maths', 1, false)], total: 1 },
    });
    expect(texts()).toContain('Impossible de charger les matières.');

    isDown = false;
    await press('Réessayer');
    expect(texts()).toContain('Maths');
  });
});
