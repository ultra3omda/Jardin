import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { router } from '@/lib/api/__tests__/fake-navigation';
import {
  fakeSchoolRoutes,
  frenchTab,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { getStudent } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import * as csv from '@/lib/ui/export-csv';
import { useToastStore } from '@/lib/ui/use-toast';
import { StudentsList } from '../students-list';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

function row(id: string, firstName: string, lastName: string, overrides = {}) {
  return {
    id,
    firstName,
    lastName,
    dateOfBirth: '2019-03-08',
    sex: 'F',
    classroom: 'CP-A',
    classId: 'c1',
    class: { id: 'c1', name: 'CP-A', level: 'CP' },
    enrollmentDate: '2025-09-01',
    photoUrl: null,
    status: 'ACTIVE',
    archivedAt: null,
    parentEmail: `${id}@famille.test`,
    ...overrides,
  };
}

const LINA = row('s1', 'Lina', 'Ben Ali', { photoUrl: 'https://photos.test/lina.jpg' });
const ELYES = row('s2', 'Élyes', 'Zouari');
const NOUR = row('s3', 'Nour', 'Mansour', { archivedAt: '2026-11-30T09:00:00.000Z' });

const page = (items: unknown[]) => ({ items, total: items.length, page: 1, pageSize: 25 });

/** A school whose list answers by status, and where archiving and restoring always work. */
function school(overrides: Record<string, (request: SentRequest) => unknown> = {}) {
  return fakeSchoolRoutes({
    'GET /api/students': ({ query }) =>
      page(query.get('status') === 'ARCHIVED' ? [NOUR] : [LINA, ELYES]),
    'GET /api/classes': () => ({
      items: [
        { id: 'c0', name: 'CP-A', level: 'CP', schoolYear: '2025-2026' },
        { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' },
      ],
      total: 2,
    }),
    'DELETE /api/students/s1': () => null,
    'DELETE /api/students/s2': () => null,
    'POST /api/students/s3/restore': () => NOUR,
    'POST /api/students/export': () => ({
      items: [
        {
          lastName: 'Ben Ali',
          firstName: 'Lina',
          classroom: 'CP-A',
          parentEmail: 's1@famille.test',
          dateOfBirth: '2019-03-08',
        },
      ],
    }),
    ...overrides,
  });
}

const toasts = () => useToastStore.getState().toasts.map((toast) => toast.message);
const sentTo = (sent: SentRequest[], method: string) => sent.filter((r) => r.method === method);

async function openList() {
  const user = userEvent.setup();
  render(<StudentsList />, { wrapper: frenchTab() });
  await screen.findByRole('row', { name: /Lina Ben Ali/ });
  return user;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T10:00:00Z') });
  useToastStore.setState({ toasts: [] });
  signIn('SCHOOL_ADMIN');
});
afterEach(() => {
  closeSchool();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('The list of pupils', () => {
  it('asks the API for the exported file, which records who took it', async () => {
    const download = vi.spyOn(csv, 'downloadCsv').mockImplementation(() => {});
    const sent = school();
    const user = await openList();

    await user.click(screen.getByRole('checkbox', { name: 'Sélectionner Lina Ben Ali' }));
    await user.click(screen.getByRole('button', { name: 'Exporter' }));

    await waitFor(() => expect(download).toHaveBeenCalledOnce());
    expect(sentTo(sent, 'POST')).toEqual([
      expect.objectContaining({ path: '/api/students/export', body: { studentIds: ['s1'] } }),
    ]);
    expect(download).toHaveBeenCalledWith(
      'eleves.csv',
      'Nom;Prénom;Classe;Parent;Date de naissance\nBen Ali;Lina;CP-A;s1@famille.test;2019-03-08',
    );
  });

  it('says why an export failed', async () => {
    school({
      'POST /api/students/export': () =>
        refuseWith(403, 'FORBIDDEN_ROLE', 'Réservé à la direction.'),
    });
    const user = await openList();

    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Exporter' }));

    await waitFor(() => expect(toasts()).toEqual(['Réservé à la direction.']));
  });

  it('archives the chosen pupils, and says that they can come back', async () => {
    const sent = school();
    const user = await openList();

    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Archiver' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Archiver 2 élèves ?' }));
    expect(dialog.getByText(/restaurer/)).toBeInTheDocument();
    expect(sentTo(sent, 'DELETE')).toEqual([]);

    await user.click(dialog.getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentTo(sent, 'DELETE').map((r) => r.path)).toEqual([
      '/api/students/s1',
      '/api/students/s2',
    ]);
    expect(toasts()).toEqual(['2 élèves archivés.']);
  });

  it('goes back a page once the last pupil of the last one is archived', async () => {
    let isArchived = false;
    school({
      'GET /api/students': ({ query }) => {
        const isFirst = query.get('page') === '1';
        const items = isFirst ? [LINA] : isArchived ? [] : [ELYES];
        return { items, total: isArchived ? 25 : 26, page: isFirst ? 1 : 2, pageSize: 25 };
      },
      'DELETE /api/students/s2': () => {
        isArchived = true;
        return null;
      },
    });
    const user = await openList();
    await user.click(screen.getByRole('button', { name: 'Suivant' }));

    await user.click(await screen.findByRole('checkbox', { name: 'Sélectionner Élyes Zouari' }));
    await user.click(screen.getByRole('button', { name: 'Archiver' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archiver' }));

    expect(await screen.findByRole('row', { name: /Lina Ben Ali/ })).toBeInTheDocument();
    expect(screen.queryByText('Aucun élève')).not.toBeInTheDocument();
  });

  it('reads the file of an archived pupil again, wherever it is shown', async () => {
    const File = () => {
      const file = useResource(['student', 's1'], (token) => getStudent(token, 's1'));
      return <p>{file.data?.archivedAt ? 'Dossier archivé' : 'Dossier ouvert'}</p>;
    };
    let archivedAt: string | null = null;
    school({
      'GET /api/students/s1': () => ({ ...LINA, archivedAt }),
      'DELETE /api/students/s1': () => {
        archivedAt = '2026-12-23T10:00:00.000Z';
        return null;
      },
    });
    const user = userEvent.setup();
    render(
      <>
        <StudentsList />
        <File />
      </>,
      { wrapper: frenchTab() },
    );

    await user.click(await screen.findByRole('checkbox', { name: 'Sélectionner Lina Ben Ali' }));
    await user.click(screen.getByRole('button', { name: 'Archiver' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archiver' }));

    expect(await screen.findByText('Dossier archivé')).toBeInTheDocument();
  });

  it('names the pupils that could not be archived, and why', async () => {
    school({
      'DELETE /api/students/s2': () => refuseWith(403, 'FORBIDDEN_ROLE', 'Réservé à la direction.'),
    });
    const user = await openList();

    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Archiver' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archiver' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toasts()).toEqual(['1 élève archivé.', 'Élyes Zouari : Réservé à la direction.']);
    expect(screen.getByRole('checkbox', { name: 'Sélectionner Élyes Zouari' })).toBeChecked();
  });

  it('brings an archived pupil back from the archive', async () => {
    const sent = school();
    const user = await openList();

    await user.selectOptions(screen.getByLabelText('Afficher'), 'Élèves archivés');
    const archived = await screen.findByRole('row', { name: /Mansour Nour/ });
    expect(archived).toHaveTextContent('30/11/2026');
    await user.click(within(archived).getByRole('button', { name: 'Restaurer : Nour Mansour' }));

    await waitFor(() => expect(toasts()).toEqual(['Nour Mansour est de retour dans les listes.']));
    expect(sentTo(sent, 'POST').map((r) => r.path)).toEqual(['/api/students/s3/restore']);
  });

  it('finds the pupils who left, apart from those of the school', async () => {
    const sent = school();
    const user = await openList();

    await user.selectOptions(screen.getByLabelText('Afficher'), 'Anciens élèves');

    await waitFor(() => expect(sent.at(-1)?.query.get('status')).toBe('ALUMNI'));
  });

  it('tells two classes of the same name apart by their school year', async () => {
    const sent = school();
    const user = await openList();
    const filter = screen.getByLabelText('Filtrer par classe');

    await within(filter).findByRole('group', { name: '2025-2026' });
    const thisYear = within(filter).getByRole('group', { name: '2026-2027' });
    await user.selectOptions(filter, within(thisYear).getByRole('option', { name: /CP-A/ }));

    await waitFor(() => expect(sent.at(-1)?.query.get('classId')).toBe('c1'));
  });

  it('downloads the photos of the rows on screen only', async () => {
    school();
    await openList();

    const photo = document.querySelector('img[src="https://photos.test/lina.jpg"]');
    expect(photo).toHaveAttribute('loading', 'lazy');
    expect(photo).toHaveAttribute('width', '36');
    expect(photo).toHaveAttribute('height', '36');
  });

  it('shows a teacher the pupils without their parents’ address nor any action', async () => {
    signIn('TEACHER');
    const { parentEmail: _hidden, ...withoutAddress } = LINA;
    school({ 'GET /api/students': () => page([withoutAddress]) });
    await openList();

    expect(screen.queryByRole('columnheader', { name: 'Parent' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Élèves archivés' })).not.toBeInTheDocument();
  });

  it('says that a pupil has no class instead of leaving the cell empty', async () => {
    school({
      'GET /api/students': () =>
        page([row('s1', 'Lina', 'Ben Ali', { classId: null, class: null, classroom: '' })]),
    });
    await openList();

    expect(screen.getByRole('row', { name: /Lina Ben Ali/ })).toHaveTextContent('Sans classe');
  });
});

describe('A line of the list', () => {
  beforeEach(() => router.push.mockClear());

  it('opens the file of its pupil by a click, or by the link of their name', async () => {
    school();
    const user = await openList();
    const line = screen.getByRole('row', { name: /Lina Ben Ali/ });

    await user.click(within(line).getByText('08/03/2019'));
    expect(router.push).toHaveBeenLastCalledWith('/students/s1');

    // The name is the one link of the line, for the keyboard and for a screen reader: the line
    // itself is not a second stop, and no « Voir » link stands at its end.
    const other = screen.getByRole('row', { name: /Élyes Zouari/ });
    expect(within(other).getByRole('link', { name: 'Élyes Zouari' })).toHaveAttribute(
      'href',
      '/students/s2',
    );
    expect(within(other).getAllByRole('link')).toHaveLength(1);
    expect(other).not.toHaveAttribute('tabindex');
  });

  it('stays closed when its box is ticked', async () => {
    school();
    const user = await openList();

    await user.click(screen.getByRole('checkbox', { name: 'Sélectionner Lina Ben Ali' }));

    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('1 sélectionné');
    // The ticked line is told from the others, and the bar holds at the bottom of the screen.
    expect(screen.getByRole('row', { name: /Lina Ben Ali/ })).toHaveClass('bg-accent');
    expect(screen.getByRole('row', { name: /Élyes Zouari/ })).not.toHaveClass('bg-accent');
    expect(screen.getByRole('status')).toHaveClass('sticky', 'bottom-4');
  });

  it('writes the first name first, and says of a pupil who left that they did', async () => {
    school({
      'GET /api/students': () => page([LINA, row('s4', 'Sami', 'Trabelsi', { status: 'ALUMNI' })]),
    });
    await openList();

    expect(screen.getByRole('row', { name: /Lina Ben Ali/ })).not.toHaveTextContent('Ancien élève');
    const chip = within(screen.getByRole('row', { name: /Sami Trabelsi/ })).getByText(
      'Ancien élève',
    );
    // Without follow-up: a dash and a word, never the colour alone.
    expect(chip).toHaveAttribute('data-status', 'neutral');
    expect(chip.querySelector('svg')).toBeInTheDocument();
  });
});

describe('What narrows the list', () => {
  it('is read as chips, and a click on one takes it away', async () => {
    const sent = school();
    const user = await openList();

    await user.selectOptions(screen.getByLabelText('Afficher'), 'ARCHIVED');
    const chips = within(await screen.findByRole('list', { name: 'Filtres appliqués' }));
    await user.click(chips.getByRole('button', { name: 'Retirer le filtre Élèves archivés' }));

    await waitFor(() => expect(sent.at(-1)?.query.get('status')).toBeNull());
    expect(screen.getByLabelText('Afficher')).toHaveValue('ACTIVE');
    expect(screen.queryByRole('list', { name: 'Filtres appliqués' })).not.toBeInTheDocument();
  });

  it('offers to clear a search that finds nobody, without the picture of an empty school', async () => {
    school({ 'GET /api/students': ({ query }) => page(query.get('search') ? [] : [LINA]) });
    const user = await openList();

    await user.type(screen.getByLabelText('Rechercher un élève'), 'zzz');
    expect(await screen.findByText('Aucun élève pour « zzz ».')).toBeInTheDocument();
    expect(document.querySelector('img[src*="aucun-eleve"]')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(await screen.findByRole('row', { name: /Lina Ben Ali/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Rechercher un élève')).toHaveValue('');
  });

  it('shows an empty school its picture and the two ways to fill it', async () => {
    school({ 'GET /api/students': () => page([]) });
    render(<StudentsList />, { wrapper: frenchTab() });

    expect(await screen.findByRole('link', { name: 'Nouvel élève' })).toHaveAttribute(
      'href',
      '/students/new',
    );
    expect(screen.getByRole('link', { name: 'Importer un fichier' })).toHaveAttribute(
      'href',
      '/students/bulk-import',
    );
    expect(document.querySelector('img[src*="aucun-eleve"]')).not.toBeNull();
  });
});
