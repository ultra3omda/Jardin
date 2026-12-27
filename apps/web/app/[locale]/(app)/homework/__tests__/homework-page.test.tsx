import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { router } from '@/lib/api/__tests__/fake-navigation';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { ChildHomework, Homework } from '@/lib/api/homework';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { named } from '@/lib/test-utils/row-menu';
import HomeworkPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const SHEET = 'https://assets.example.test/homework/t1/sheet.pdf';

function homework(id: string, title: string, rest: Partial<Homework> = {}): Homework {
  return {
    id,
    classId: 'c1',
    className: 'CP A',
    subjectId: null,
    subjectName: null,
    title,
    instructions: 'Page 42, les trois premiers.',
    attachmentUrl: null,
    dueDate: '2026-10-22T00:00:00.000Z',
    createdById: 'user-TEACHER',
    submissionCount: 0,
    submittedCount: 0,
    createdAt: '',
    updatedAt: '',
    ...rest,
  };
}

const READING = homework('h1', 'Lecture', {
  subjectId: 'm1',
  subjectName: 'Français',
  attachmentUrl: SHEET,
});

const CLASSES = [
  { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CP B', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c0', name: 'CP A', level: 'CP', schoolYear: '2025-2026' },
];

interface School {
  items?: Homework[];
  total?: number;
  classes?: () => unknown;
  /** An answer other than the usual one to what is written. */
  onWrite?: () => unknown;
}

function openSchool({
  items = [READING],
  total = items.length,
  classes = () => ({ items: CLASSES, total: CLASSES.length }),
  onWrite,
}: School = {}) {
  const write = () => onWrite?.() ?? READING;
  return fakeSchoolApi({
    '/api/homework': (_url, init) => (init?.method === 'POST' ? write() : { items, total }),
    '/api/homework/h1': (_url, init) =>
      init?.method === 'DELETE' ? (onWrite?.() ?? null) : write(),
    '/api/homework/attachment-upload-url': () => ({
      uploadUrl: 'https://storage.example.test/next-file',
      finalUrl: SHEET,
      expiresIn: 60,
    }),
    '/next-file': () => null,
    '/api/classes': classes,
    '/api/subjects': () => ({ items: [{ id: 'm1', name: 'Français', emoji: '📖' }], total: 1 }),
  });
}

/** What was sent to the API, in order. */
function sent() {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method && init.method !== 'GET')
    .filter(([url]) => String(url).startsWith('/api/'))
    .map(([url, init]) => ({
      to: `${init?.method} ${String(url)}`,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}

const press = async (name: string) => userEvent.click(await named(userEvent, name));
const open = async (name: string) => userEvent.click(await named(userEvent, name));

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  // Half past midnight on Thursday 15 October in Tunis; still Wednesday in London.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-14T23:30:00.000Z') });
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  signIn('TEACHER');
  router.push.mockClear();
});

afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('The homework given by a teacher', () => {
  it('comes by pages, with how much there is in all', async () => {
    const requested = openSchool({ total: 60 });
    renderScreen(<HomeworkPage />);

    const row = within(await screen.findByRole('row', { name: /Lecture/ }));
    expect(row.getByText('Français')).toBeTruthy();
    expect(row.getByText('22/10/2026')).toBeTruthy();
    expect(row.getByText('Pas encore suivi')).toBeTruthy();
    // The title is the one link to what was handed in: no « Voir » link at its end repeats it.
    expect(row.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('60 devoirs')).toBeTruthy();

    await press('Suivant');
    await waitFor(() => expect(requested.at(-1)).toMatch(/[?&]page=2(&|$)/));
  });

  it('opens what was handed in by a click anywhere on its row, or by the link of its title', async () => {
    openSchool();
    renderScreen(<HomeworkPage />);
    const row = await screen.findByRole('row', { name: /Lecture/ });

    await userEvent.click(within(row).getByText('Français'));
    expect(router.push).toHaveBeenLastCalledWith('/homework/h1');
    expect(router.push).toHaveBeenCalledTimes(1);

    // The one stop of the row for the keyboard, and what a screen reader finds.
    expect(within(row).getByRole('link', { name: 'Lecture' })).toHaveAttribute(
      'href',
      '/homework/h1',
    );
    expect(row).not.toHaveAttribute('tabindex');
  });

  it('keeps the buttons of a row to themselves: correcting opens the form, not the page', async () => {
    openSchool();
    renderScreen(<HomeworkPage />);

    await open('Modifier : Lecture');

    expect(within(screen.getByRole('dialog')).getByLabelText<HTMLInputElement>(/Titre/).value).toBe(
      'Lecture',
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it('invites to give the first one when there is none, with the button that does it', async () => {
    openSchool({ items: [] });
    renderScreen(<HomeworkPage />);

    const nothing = within(await screen.findByRole('status', { name: 'Aucun devoir' }));
    await userEvent.click(nothing.getByRole('button', { name: 'Donner un devoir' }));

    expect(within(screen.getByRole('dialog')).getByLabelText(/Titre/)).toBeTruthy();
  });

  it('is found by class, among the classes of the teacher', async () => {
    const requested = openSchool({ total: 60 });
    renderScreen(<HomeworkPage />);
    await screen.findByText('60 devoirs');
    await press('Suivant');

    await userEvent.selectOptions(screen.getByLabelText('Classe'), 'c2');

    await waitFor(() => expect(requested.at(-1)).toContain('classId=c2'));
    expect(requested.at(-1)).toMatch(/[?&]page=1(&|$)/);
    expect(requested).toContain('/api/classes?mine=true');
    expect(requested).not.toContain('/api/classes');
  });

  it('can be asked for again when it could not be loaded', async () => {
    let isDown = true;
    fakeSchoolApi({
      '/api/classes': () => ({ items: CLASSES, total: 3 }),
      '/api/homework': () => (isDown ? refuse(503) : { items: [READING], total: 1 }),
    });
    renderScreen(<HomeworkPage />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Impossible de charger les devoirs.');

    isDown = false;
    await press('Réessayer');
    expect(await screen.findByRole('row', { name: /Lecture/ })).toBeTruthy();
  });

  it('is due a week later at the school, for a class, with a subject and a file', async () => {
    openSchool({ items: [] });
    renderScreen(<HomeworkPage />);
    await screen.findByText('Aucun devoir');
    await press('Nouveau devoir');

    const form = within(screen.getByRole('dialog', { name: 'Nouveau devoir' }));
    expect(form.getByLabelText<HTMLInputElement>(/Échéance/).value).toBe('2026-10-22');
    await userEvent.selectOptions(form.getByLabelText(/Classe/), 'c1');
    await userEvent.selectOptions(form.getByLabelText('Matière'), 'm1');
    type(/Titre/, 'Lecture');
    type(/Consigne/, 'Lire la page 12.');
    await userEvent.upload(
      form.getByLabelText('Joindre un fichier'),
      new File(['%PDF'], 'fiche.pdf', { type: 'application/pdf' }),
    );
    expect(await form.findByRole('link', { name: 'Ouvrir la pièce jointe' })).toBeTruthy();
    await press('Créer');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent()).toEqual([
      {
        to: 'POST /api/homework/attachment-upload-url',
        body: { contentType: 'application/pdf', size: '%PDF'.length },
      },
      {
        to: 'POST /api/homework',
        body: {
          classId: 'c1',
          subjectId: 'm1',
          title: 'Lecture',
          instructions: 'Lire la page 12.',
          dueDate: '2026-10-22',
          attachmentUrl: SHEET,
        },
      },
    ]);
  });

  it('is given once, even when the button is clicked twice in a row', async () => {
    openSchool({ items: [], onWrite: () => homework('h1', 'Lecture') });
    renderScreen(<HomeworkPage />);
    await open('Nouveau devoir');
    await userEvent.selectOptions(
      within(screen.getByRole('dialog')).getByLabelText(/Classe/),
      'c1',
    );
    type(/Titre/, 'Lecture');
    type(/Consigne/, 'Lire la page 12.');
    const create = screen.getByRole('button', { name: 'Créer' });
    fireEvent.click(create);
    fireEvent.click(create);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent()).toHaveLength(1);
  });

  it('stays in the form when it is not saved, with the reason', async () => {
    openSchool({ items: [], onWrite: () => refuse(503) });
    renderScreen(<HomeworkPage />);
    await screen.findByText('Aucun devoir');
    await press('Nouveau devoir');
    await userEvent.selectOptions(
      within(screen.getByRole('dialog')).getByLabelText(/Classe/),
      'c1',
    );
    type(/Titre/, 'Lecture');
    type(/Consigne/, 'Lire la page 12.');
    await press('Créer');

    expect((await screen.findByRole('alert')).textContent).toContain(
      "Le devoir n'est pas enregistré.",
    );
    expect(screen.getByLabelText<HTMLInputElement>(/Titre/).value).toBe('Lecture');

    await press('Créer');
    await waitFor(() => expect(sent()).toHaveLength(2));
  });

  it('says what is missing before it is sent', async () => {
    openSchool({ items: [] });
    renderScreen(<HomeworkPage />);
    await screen.findByText('Aucun devoir');
    await press('Nouveau devoir');
    await press('Créer');

    const form = within(screen.getByRole('dialog'));
    await form.findAllByRole('alert');
    for (const label of ['Classe', 'Titre', 'Consigne']) {
      expect(form.getByLabelText(label)).toHaveAccessibleDescription('Ce champ est obligatoire.');
    }
    expect(sent()).toEqual([]);
  });

  it('says when the classes could not be loaded, and asks for them again', async () => {
    let isDown = true;
    openSchool({
      items: [],
      classes: () => (isDown ? refuse(503) : { items: CLASSES, total: CLASSES.length }),
    });
    renderScreen(<HomeworkPage />);
    await screen.findByText('Aucun devoir');
    await press('Nouveau devoir');
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Impossible de charger les classes.',
    );

    isDown = false;
    await press('Réessayer');
    const form = within(screen.getByRole('dialog'));
    expect(await form.findByRole('option', { name: 'CP B' })).toBeTruthy();
  });

  it('is corrected: only what changed is sent, and what was emptied is removed', async () => {
    openSchool();
    renderScreen(<HomeworkPage />);
    await open('Modifier : Lecture');
    type(/Échéance/, '2026-10-23');
    await userEvent.selectOptions(screen.getByLabelText('Matière'), '');
    await press('Retirer la pièce jointe');
    await press('Enregistrer');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent()).toEqual([
      {
        to: 'PATCH /api/homework/h1',
        body: { dueDate: '2026-10-23', subjectId: null, attachmentUrl: null },
      },
    ]);
  });

  it('keeps its class once something was recorded about it', async () => {
    openSchool({ items: [{ ...READING, submissionCount: 3, submittedCount: 2 }] });
    renderScreen(<HomeworkPage />);
    expect(await screen.findByText('2 rendus')).toBeTruthy();
    await press('Modifier : Lecture');

    const form = within(screen.getByRole('dialog'));
    expect(form.getByLabelText<HTMLSelectElement>(/Classe/).disabled).toBe(true);
    expect(form.getByText(/des rendus sont déjà notés/)).toBeTruthy();
  });

  it('is removed once confirmed, and stays when the removal fails', async () => {
    let isDown = true;
    openSchool({ onWrite: () => (isDown ? refuse(503) : null) });
    renderScreen(
      <>
        <HomeworkPage />
        <Toaster />
      </>,
    );
    await open('Supprimer : Lecture');
    expect(sent()).toEqual([]);
    await press('Supprimer');
    expect(await screen.findByText(/^Le devoir n'est pas supprimé\./)).toBeTruthy();

    isDown = false;
    await press('Supprimer');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent().map(({ to }) => to)).toEqual([
      'DELETE /api/homework/h1',
      'DELETE /api/homework/h1',
    ]);
  });
});

describe('The homework a parent reads', () => {
  const forChild = (id: string, title: string, rest: Partial<ChildHomework> = {}) => ({
    ...homework(id, title, { subjectName: 'Maths' }),
    studentId: 's1',
    studentName: 'Aya Ben Ali',
    status: 'PENDING',
    recorded: false,
    ...rest,
  });

  const past = { dueDate: '2026-10-14T00:00:00.000Z' };

  beforeEach(() => signIn('PARENT'));

  it('is shown for each child, with its status and its file, and nothing to write', async () => {
    fakeSchoolApi({
      '/api/homework/my-children': () => ({
        items: [
          forChild('h1', 'Lecture', { attachmentUrl: SHEET }),
          forChild('h1', 'Lecture', { studentId: 's2', studentName: 'Adam Ben Ali' }),
          forChild('h2', 'Dictée', past),
          forChild('h3', 'Exposé', { ...past, status: 'SUBMITTED', recorded: true }),
          forChild('h4', 'Fiche', { ...past, recorded: true }),
        ],
        total: 5,
      }),
    });
    renderScreen(<HomeworkPage />);

    const [first] = await screen.findAllByRole('article', { name: 'Lecture' });
    const card = within(first!);
    expect(card.getByText('Pour le jeudi 22 octobre 2026')).toBeTruthy();
    expect(card.getByText(/Aya Ben Ali/)).toBeTruthy();
    expect(card.getByRole('link', { name: 'Ouvrir la pièce jointe' }).getAttribute('href')).toBe(
      SHEET,
    );
    const statuses = screen
      .getAllByRole('article')
      .map(
        (article) => within(article).getByText(/^(À rendre|Rendu|Échéance passée)$/).textContent,
      );
    expect(statuses).toEqual(['À rendre', 'À rendre', 'Échéance passée', 'Rendu', 'À rendre']);
    expect(screen.queryAllByRole('button')).toEqual([]);
    // A shape and a word in the colour of what they mean; « nothing known » has no colour.
    const meanings = screen
      .getAllByRole('article')
      .map((article) => article.querySelector('[data-status]')?.getAttribute('data-status'));
    expect(meanings).toEqual(['info', 'info', 'neutral', 'positive', 'info']);
    // Under what a family looks for, when it is due: the nearest first, what is over last.
    const groups = screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent);
    expect(groups).toEqual(['Plus tard', 'Déjà passés']);
  });

  it('goes back to the previous ones, and says when they do not come', async () => {
    let isDown = true;
    fakeSchoolApi({
      '/api/homework/my-children': ({ searchParams }) => {
        if (searchParams.get('page') === '1') {
          return { items: [forChild('h1', 'Lecture')], total: 2 };
        }
        return isDown ? refuse(503) : { items: [forChild('h2', 'Dictée')], total: 2 };
      },
    });
    renderScreen(<HomeworkPage />);
    expect(await screen.findByText('1 sur 2')).toBeTruthy();

    await press('Voir les devoirs précédents');
    expect((await screen.findByRole('alert')).textContent).toContain(
      "La suite n'a pas pu être chargée.",
    );
    expect(screen.getByRole('article', { name: 'Lecture' })).toBeTruthy();

    isDown = false;
    await press('Voir les devoirs précédents');
    expect(await screen.findByRole('article', { name: 'Dictée' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Voir les devoirs précédents' })).toBeNull();
  });

  it('never opens an address that is not one of a site', async () => {
    fakeSchoolApi({
      '/api/homework/my-children': () => ({
        items: [forChild('h1', 'Lecture', { attachmentUrl: 'javascript:alert(1)' })],
        total: 1,
      }),
    });
    renderScreen(<HomeworkPage />);

    expect(await screen.findByRole('article', { name: 'Lecture' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
