import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRouter } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { useUnpaid } from '@/lib/api/fees';
import { useToastStore } from '@/lib/ui/use-toast';
import { inMenu } from '@/lib/test-utils/row-menu';

import { StudentDetail } from '../[id]/student-detail';
import { StudentsList } from '../students-list';
import { aStudentFile, CLASSES } from './a-student';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

type Routes = Parameters<typeof fakeSchoolRoutes>[0];
const QUESTION = 'Il reste des frais à payer';

const pupils = [
  aStudentFile(),
  aStudentFile({ id: 's2', firstName: 'Élyes', lastName: 'Zouari' }),
  aStudentFile({ id: 's3', firstName: 'Nour', lastName: 'Mansour' }),
];

/** The API keeps a pupil who owes something, until it is told what becomes of it. */
const owing =
  (due: number, upcoming: number) =>
  ({ query }: SentRequest) => {
    if (query.has('openBalance')) return null;
    const refusal = refuseWith(409, 'STUDENT_HAS_OPEN_BALANCE', 'Il reste des frais.');
    Object.assign(refusal.body, { due, upcoming });
    return refusal;
  };

const school = (routes: Routes) =>
  fakeSchoolRoutes({
    'GET /api/students': () => ({ items: pupils, total: pupils.length, page: 1, pageSize: 25 }),
    'GET /api/students/s1': () => pupils[0],
    'GET /api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
    'GET /api/parent-relations': () => ({ items: [], total: 0 }),
    'GET /api/billing/unpaid': () => [],
    ...routes,
  });

const deletions = (sent: SentRequest[]) =>
  sent
    .filter(({ method }) => method === 'DELETE')
    .map(({ path, query }) => [path.split('/').at(-1), query.get('openBalance')]);
const said = () => useToastStore.getState().toasts.map(({ message }) => message);
/** From the menu of a file, or from the bar of the pupils chosen in the list. */
const toArchive = async (user: ReturnType<typeof userEvent.setup>) =>
  screen.queryByRole('button', { name: 'Archiver' }) ?? inMenu(user, 'Archiver');
const archive = async (user: ReturnType<typeof userEvent.setup>, title: string) => {
  await user.click(await toArchive(user));
  const dialog = within(await screen.findByRole('dialog', { name: title }));
  await user.click(dialog.getByRole('button', { name: 'Archiver' }));
};
const question = async () => within(await screen.findByRole('dialog', { name: QUESTION }));

beforeEach(() => {
  vi.clearAllMocks();
  signIn('SCHOOL_ADMIN');
  useToastStore.getState().clear();
});
afterEach(closeSchool);

describe('Archiving a pupil who still owes something', () => {
  async function archiveLina(routes: Routes, beside?: JSX.Element) {
    const sent = school(routes);
    const user = userEvent.setup();
    renderScreen(
      <>
        <StudentDetail id="s1" />
        {beside}
      </>,
    );
    await archive(user, 'Archiver Lina Ben Ali ?');
    return { sent, user };
  }

  it('says how much, and asks what becomes of what is not due yet', async () => {
    const { sent, user } = await archiveLina({ 'DELETE /api/students/s1': owing(80, 400) });

    const dialog = await question();
    expect(
      dialog.getByText(/^Lina Ben Ali : 80,000.TND à régler, 400,000.TND à venir$/),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(dialog.getByRole('button', { name: 'Archiver' })).toBeDisabled();
    expect(dialog.getByText(/Elles reviennent si vous restaurez la fiche\.$/)).toBeInTheDocument();
    await user.click(dialog.getByRole('radio', { name: /^Les annuler/ }));
    await user.click(dialog.getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(useRouter().push).toHaveBeenCalledWith('/students'));
    expect(deletions(sent)).toEqual([
      ['s1', null],
      ['s1', 'cancel'],
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the whole debt when that is what was chosen', async () => {
    const { sent, user } = await archiveLina({ 'DELETE /api/students/s1': owing(0, 400) });

    const dialog = await question();
    expect(dialog.getByText(/^Lina Ben Ali : 400,000.TND à venir$/)).toBeInTheDocument();
    await user.click(dialog.getByRole('radio', { name: 'Les garder' }));
    await user.click(dialog.getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(deletions(sent)).toContainEqual(['s1', 'keep']));
  });

  it('has nothing to choose when all of it is due: it is said, then confirmed', async () => {
    const { sent, user } = await archiveLina({ 'DELETE /api/students/s1': owing(80, 0) });

    const dialog = await question();
    expect(dialog.getByText(/^Lina Ben Ali : 80,000.TND à régler$/)).toBeInTheDocument();
    expect(dialog.getByText('Ce qui est déjà dû reste à payer.')).toBeInTheDocument();
    expect(dialog.queryByRole('radio')).toBeNull();
    await user.click(dialog.getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(deletions(sent)).toContainEqual(['s1', 'keep']));
  });

  it('is given up without an answer: the pupil stays, and the page says so', async () => {
    const { sent, user } = await archiveLina({ 'DELETE /api/students/s1': owing(80, 400) });

    await user.click((await question()).getByRole('button', { name: 'Annuler' }));

    await waitFor(() => expect(said()).toEqual(['Il reste des frais à payer. Archivage annulé.']));
    expect(deletions(sent)).toEqual([['s1', null]]);
    expect(useRouter().push).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says why when the second request fails', async () => {
    const { user } = await archiveLina({
      'DELETE /api/students/s1': (request) =>
        request.query.has('openBalance')
          ? refuseWith(404, 'STUDENT_NOT_FOUND', "Cet élève n'existe plus.")
          : owing(80, 0)(request),
    });

    await user.click((await question()).getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(said()).toHaveLength(1));
    expect(useRouter().push).not.toHaveBeenCalled();
  });

  it('makes the screens about fees read what is owed again', async () => {
    const Unpaid = () => <p>{useUnpaid({ when: 'late' }).data ? 'Lu' : 'En cours'}</p>;
    const { sent, user } = await archiveLina(
      { 'DELETE /api/students/s1': owing(0, 400) },
      <Unpaid />,
    );
    const readings = () => sent.filter(({ path }) => path === '/api/billing/unpaid').length;
    const dialog = await question();
    expect(readings()).toBe(1);

    await user.click(dialog.getByRole('radio', { name: 'Les annuler' }));
    await user.click(dialog.getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(readings()).toBe(2));
  });
});

describe('Archiving several pupils', () => {
  async function archiveAll(routes: Routes) {
    const sent = school(routes);
    const user = userEvent.setup();
    renderScreen(<StudentsList />);
    await user.click(await screen.findByRole('checkbox', { name: 'Tout sélectionner' }));
    await archive(user, 'Archiver 3 élèves ?');
    return { sent, user };
  }

  it('asks once for all those who owe something, when all the answers are there', async () => {
    let answerForNour = (): void => undefined;
    const { sent, user } = await archiveAll({
      'DELETE /api/students/s1': owing(80, 400),
      'DELETE /api/students/s2': () => null,
      'DELETE /api/students/s3': async (request) => {
        if (!request.query.has('openBalance')) {
          await new Promise<void>((resolve) => (answerForNour = resolve));
        }
        return owing(0, 200)(request);
      },
    });
    await waitFor(() => expect(deletions(sent)).toHaveLength(3));
    expect(screen.queryByRole('dialog', { name: QUESTION })).toBeNull();
    answerForNour();

    const dialog = await question();
    expect(dialog.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      expect.stringMatching(/^Lina Ben Ali : 80,000.TND à régler, 400,000.TND à venir$/),
      expect.stringMatching(/^Nour Mansour : 200,000.TND à venir$/),
    ]);
    await user.click(dialog.getByRole('radio', { name: 'Les annuler' }));
    await user.click(dialog.getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(said()).toEqual(['3 élèves archivés.']));
    expect(deletions(sent).slice(3)).toEqual([
      ['s1', 'cancel'],
      ['s3', 'cancel'],
    ]);
  });

  it('archives the others when the question is left without an answer', async () => {
    const { user } = await archiveAll({
      'DELETE /api/students/s1': owing(80, 400),
      'DELETE /api/students/s2': () => null,
      'DELETE /api/students/s3': () => null,
    });

    await user.click((await question()).getByRole('button', { name: 'Annuler' }));

    await waitFor(() =>
      expect(said()).toEqual([
        '2 élèves archivés.',
        'Lina Ben Ali : Il reste des frais à payer. Archivage annulé.',
      ]),
    );
    expect(screen.getByRole('checkbox', { name: 'Sélectionner Lina Ben Ali' })).toBeChecked();
  });
});
