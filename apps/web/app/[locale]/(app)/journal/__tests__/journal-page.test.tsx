import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  closeSchool,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { DailyLog } from '@/lib/api/journal';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import JournalPage from '../page';

const TODAY = '2026-10-15';

function schoolClass(id: string, name: string) {
  return { id, name, level: 'PS', schoolYear: '2026-2027', createdAt: '', updatedAt: '' };
}

const PETITS = schoolClass('c1', 'Petite section');
const MOYENS = schoolClass('c2', 'Moyenne section');

const NAMES: Record<string, string> = { s1: 'Aziz Ayari', s2: 'Lina Bouzid', s3: 'Sami Cherif' };

function entry(studentId: string, rest: Partial<DailyLog> = {}): DailyLog {
  return {
    id: `e-${studentId}`,
    studentId,
    studentName: NAMES[studentId] ?? '',
    date: TODAY,
    meals: null,
    nap: null,
    mood: null,
    bathroom: null,
    activitiesNote: null,
    generalNote: null,
    photoUrl: null,
    authorId: 'u1',
    createdAt: '',
    updatedAt: '',
    ...rest,
  };
}

function line(studentId: string, status: string | null = null) {
  const [firstName, lastName] = (NAMES[studentId] ?? '').split(' ');
  return { studentId, firstName, lastName, status, notes: null, recordedIn: null };
}

interface School {
  entries?: DailyLog[];
  mine?: unknown[];
  lines?: unknown[];
  /** Total announced for the lists, when it is more than what they hold. */
  total?: number;
  /** An answer other than the usual one to what is written. */
  onWrite?: () => unknown;
}

/** A school whose journal answers by day, class and pupil. The pupils are all in the first class. */
function openSchool({ entries = [], mine = [PETITS], ...rest }: School = {}) {
  const lines = rest.lines ?? [line('s1'), line('s2'), line('s3')];
  const write = () => rest.onWrite?.() ?? entry('s1');
  return fakeSchoolApi({
    '/api/classes': ({ searchParams }) => {
      const items = searchParams.get('mine') === 'true' ? mine : [PETITS, MOYENS];
      return { items, total: items.length };
    },
    '/api/students/directory': () => ({
      items: [pupil('s1', 'Aziz', 'Ayari'), pupil('s2', 'Lina', 'Bouzid')],
      total: 2,
    }),
    '/api/attendance/sheet': () => ({
      classId: 'c1',
      className: 'Petite section',
      date: TODAY,
      lastSaved: null,
      lines,
    }),
    '/api/journal': ({ searchParams }, init) => {
      if (init?.method === 'POST') return write();
      const [date, studentId, classId] = ['date', 'studentId', 'classId'].map((name) =>
        searchParams.get(name),
      );
      const items = entries.filter(
        (e) =>
          (!date || e.date === date) &&
          (!studentId || e.studentId === studentId) &&
          (!classId || classId === 'c1'),
      );
      return { items, total: rest.total ?? items.length };
    },
    '/api/journal/bulk': () => rest.onWrite?.() ?? { items: [], total: 0 },
    ...Object.fromEntries(
      entries.map(({ id }) => [
        `/api/journal/${id}`,
        (_url: URL, init?: RequestInit) => (init?.method === 'DELETE' ? null : write()),
      ]),
    ),
  });
}

/** What was sent to the API, in order: `POST /api/journal { … }`. */
function sent() {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method && init.method !== 'GET')
    .map(([url, init]) => ({
      to: `${init?.method} ${String(url)}`,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}

const card = (name: string) => screen.findByRole('article', { name });
const field = (name: string) => screen.getByLabelText(name);

beforeEach(() => {
  // Half past midnight in Tunis, still the day before in UTC.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-14T23:30:00.000Z') });
  signIn('TEACHER');
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
});

afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('Journal of the day, for the staff', () => {
  it('opens on today at the school, for the class of the teacher', async () => {
    const requested = openSchool({ entries: [entry('s1', { meals: 'Tout mangé' })] });
    renderScreen(<JournalPage />);

    expect(await card('Aziz Ayari')).toHaveTextContent('A tout mangé');
    expect(screen.getByRole('heading', { name: /jeudi 15 octobre 2026/ })).toBeInTheDocument();
    const [list] = requested.filter((url) => url.startsWith('/api/journal?'));
    const asked = new URL(String(list), 'http://school.test').searchParams;
    expect(Object.fromEntries(asked)).toMatchObject({ date: TODAY, classId: 'c1', page: '1' });
  });

  it('shows the photo of a child and everything that was written about the day', async () => {
    const photoUrl = 'https://assets.example.test/journal/t1/photo.jpg';
    openSchool({
      entries: [
        entry('s2', {
          photoUrl,
          bathroom: '2 fois',
          activitiesNote: 'Peinture au doigt',
          generalNote: 'Une longue note. '.repeat(20).trim(),
        }),
      ],
    });
    renderScreen(<JournalPage />);

    const lina = await card('Lina Bouzid');
    expect(
      within(lina).getByRole('img', { name: 'Photo du jour : Lina Bouzid, jeudi 15 octobre 2026' }),
    ).toHaveAttribute('src', photoUrl);
    expect(lina).toHaveTextContent('2 fois');
    expect(lina).toHaveTextContent('Peinture au doigt');
    expect(lina).toHaveTextContent('Une longue note. '.repeat(20).trim());
  });

  it('shows no broken picture for a photo that has no public address', async () => {
    openSchool({ entries: [entry('s2', { photoUrl: 'r2://assets/journal/t1/photo.jpg' })] });
    renderScreen(<JournalPage />);

    expect(within(await card('Lina Bouzid')).queryByRole('img')).not.toBeInTheDocument();
  });

  it('says that nothing is written that day, and leads to the last day that is', async () => {
    openSchool({ entries: [entry('s1', { date: '2026-10-13', meals: 'La moitié' })] });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    expect(await screen.findByText(/Rien n'est noté pour le jeudi 15 octobre 2026/)).toBeVisible();
    await user.click(await screen.findByRole('button', { name: 'Voir le mardi 13 octobre 2026' }));

    expect(await card('Aziz Ayari')).toHaveTextContent('A mangé la moitié');
    expect(field('Date')).toHaveValue('2026-10-13');
  });

  it('proposes no day to come, neither to read nor to write', async () => {
    openSchool({ entries: [entry('s1', { meals: 'Rien' })] });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    await card('Aziz Ayari');
    expect(field('Date')).toHaveAttribute('max', TODAY);
    await user.click(screen.getByRole('button', { name: 'Ajouter une entrée' }));

    const written = within(screen.getByRole('dialog')).getByLabelText(/^Date/);
    expect(written).toHaveAttribute('max', TODAY);
  });

  it('leads to the other pages of a day that does not fit on one', async () => {
    const requested = openSchool({ entries: [entry('s1', { meals: 'Rien' })], total: 60 });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    await card('Aziz Ayari');
    expect(screen.getByText('60 entrées')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Suivant' }));

    await waitFor(() => expect(requested.some((url) => url.includes('page=2'))).toBe(true));
  });

  it('corrects an entry, sending only what changed', async () => {
    openSchool({ entries: [entry('s1', { meals: 'Rien', nap: '1 h', generalNote: 'À relire' })] });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    await user.click(
      within(await card('Aziz Ayari')).getByRole('button', { name: 'Modifier : Aziz Ayari' }),
    );
    expect(field('Sieste')).toHaveValue('1 h');
    await user.clear(field('Repas'));
    await user.type(field('Repas'), 'Tout mangé');
    await user.clear(field('Mot du jour'));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(sent()).toEqual([
        { to: 'PATCH /api/journal/e-s1', body: { meals: 'Tout mangé', generalNote: null } },
      ]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('completes the entry of a child who already has one that day', async () => {
    openSchool({ entries: [entry('s1', { meals: 'La moitié' })] });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    await user.click(await screen.findByRole('button', { name: 'Ajouter une entrée' }));
    await user.click(screen.getByRole('combobox', { name: 'Élève' }));
    await user.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), 'aziz');
    await user.click(await screen.findByRole('option', { name: /Aziz Ayari/ }));

    await waitFor(() => expect(field('Repas')).toHaveValue('La moitié'));
    await user.type(field('Sieste'), '1 h');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() =>
      expect(sent()).toEqual([{ to: 'PATCH /api/journal/e-s1', body: { nap: '1 h' } }]),
    );
  });

  it('keeps what is typed when it could not be saved, and says why', async () => {
    openSchool({ entries: [entry('s1', { meals: 'Rien' })], onWrite: () => refuse(503) });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    await user.click(
      within(await card('Aziz Ayari')).getByRole('button', { name: 'Modifier : Aziz Ayari' }),
    );
    await user.type(field('Sieste'), '2 h');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("L'entrée n'est pas enregistrée.");
    expect(alert).toHaveTextContent('Le service est momentanément indisponible.');
    expect(field('Sieste')).toHaveValue('2 h');
  });

  it('asks before it removes an entry', async () => {
    openSchool({ entries: [entry('s1', { meals: 'Rien' })] });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    await user.click(
      within(await card('Aziz Ayari')).getByRole('button', { name: 'Supprimer : Aziz Ayari' }),
    );
    expect(sent()).toEqual([]);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() =>
      expect(sent()).toEqual([{ to: 'DELETE /api/journal/e-s1', body: undefined }]),
    );
  });
});

describe('Journal of a whole class', () => {
  async function openGrid() {
    const user = userEvent.setup();
    renderScreen(<JournalPage />);
    await user.click(await screen.findByRole('button', { name: 'Remplir pour la classe' }));
    await screen.findByLabelText('Repas : Aziz Ayari');
    return user;
  }

  it('names the columns above the children, and says how many lines are filled in', async () => {
    openSchool();
    await openGrid();

    expect(screen.getByText('Enfant').parentElement).toHaveTextContent(
      'EnfantRepasSiesteHumeurActivités',
    );
    expect(screen.getByText('0 ligne sur 3 est remplie.', { exact: false })).toBeVisible();
  });

  it('fills what is empty for the children who are there, then saves with the exceptions', async () => {
    openSchool({
      entries: [entry('s1', { meals: 'Rien', generalNote: 'Fatigué' })],
      lines: [line('s1', 'PRESENT'), line('s2'), line('s3', 'ABSENT')],
    });
    const user = await openGrid();

    await user.selectOptions(field('Repas : toute la classe'), 'Tout mangé');
    await user.selectOptions(field('Sieste : toute la classe'), '1 h');
    await user.type(field('Activités : toute la classe'), 'Peinture');
    await user.click(screen.getByRole('button', { name: 'Remplir les cases vides' }));
    await user.selectOptions(field('Sieste : Lina Bouzid'), "N'a pas dormi");

    expect(field('Repas : Aziz Ayari')).toHaveValue('Rien');
    expect(field('Repas : Sami Cherif')).toHaveValue('');
    expect(screen.getByText('2 lignes sur 3 sont remplies.', { exact: false })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Enregistrer le journal' }));

    await waitFor(() =>
      expect(sent()).toEqual([
        {
          to: 'POST /api/journal/bulk',
          body: {
            classId: 'c1',
            date: TODAY,
            entries: [
              { studentId: 's1', nap: '1 h', activitiesNote: 'Peinture' },
              {
                studentId: 's2',
                meals: 'Tout mangé',
                nap: "N'a pas dormi",
                activitiesNote: 'Peinture',
              },
            ],
          },
        },
      ]),
    );
    expect(await screen.findByText(/Tout est enregistré/)).toBeVisible();
  });

  it('keeps an answer that is not among the usual ones', async () => {
    openSchool({ entries: [entry('s1', { meals: 'Deux bols de couscous' })] });
    await openGrid();

    expect(field('Repas : Aziz Ayari')).toHaveDisplayValue('Deux bols de couscous');
  });

  it('says the journal is not saved when saving fails, and loses nothing', async () => {
    openSchool({ onWrite: () => refuse(503) });
    const user = await openGrid();

    await user.selectOptions(field('Repas : Aziz Ayari'), 'La moitié');
    await user.click(screen.getByRole('button', { name: 'Enregistrer le journal' }));

    expect(await screen.findByRole('alert')).toHaveTextContent("Le journal n'est pas enregistré.");
    expect(field('Repas : Aziz Ayari')).toHaveValue('La moitié');
  });

  it('asks before another class takes the place of answers that are not saved', async () => {
    openSchool();
    const user = await openGrid();

    await user.selectOptions(field('Repas : Aziz Ayari'), 'La moitié');
    await user.selectOptions(field('Classe'), 'Moyenne section');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rester' }));

    expect(field('Classe')).toHaveValue('c1');
    expect(field('Repas : Aziz Ayari')).toHaveValue('La moitié');
  });

  it('cannot be filled when what is already written could not be loaded', async () => {
    openSchool();
    const answer = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      String(input).startsWith('/api/attendance/sheet')
        ? new Response('{}', { status: 503 })
        : answer!(input, init),
    );
    const user = userEvent.setup();
    renderScreen(<JournalPage />);
    await user.click(await screen.findByRole('button', { name: 'Remplir pour la classe' }));

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Enregistrer le journal' })).toBeNull();
  });
});

describe('Journal read by a parent', () => {
  it('shows the recent days of their children, page by page, with nothing to change', async () => {
    signIn('PARENT');
    const requested = openSchool({
      entries: [
        entry('s2', { meals: 'Tout mangé' }),
        entry('s2', { id: 'e-old', date: '2026-10-13', meals: 'La moitié' }),
      ],
      total: 90,
    });
    const user = userEvent.setup();
    renderScreen(<JournalPage />);

    expect(await screen.findByRole('heading', { name: 'jeudi 15 octobre 2026' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'mardi 13 octobre 2026' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Modifier|Supprimer|Ajouter|Remplir/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Suivant' }));

    await waitFor(() => expect(requested.some((url) => url.includes('page=2'))).toBe(true));
    expect(requested.some((url) => url.includes('date='))).toBe(false);
  });
});
