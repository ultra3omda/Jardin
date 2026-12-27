import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import {
  closeSchool,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Observation } from '@/lib/api/observations';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { browserThatDraws } from '@/lib/test-utils/browser-that-draws';
import { useToastStore } from '@/lib/ui/use-toast';
import { named } from '@/lib/test-utils/row-menu';
import ObservationsPage from '../page';

const LINA = pupil('s1', 'Lina', 'Ben Ali', 'c1');
const OMAR = pupil('s3', 'Omar', 'Mejri', 'c1');
const ELYES = pupil('s2', 'Élyes', 'Zouari', 'c2');

const PHOTO = 'https://assets.example.test/observations/t1/1.jpg';
const FILM = 'https://assets.example.test/observations/t1/2.mp4';

const CLASSES = [
  { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CP B', level: 'CP', schoolYear: '2026-2027' },
];

function observation(id: string, title: string, rest: Partial<Observation> = {}): Observation {
  return {
    id,
    studentId: 's1',
    studentName: 'Lina Ben Ali',
    authorId: 'user-TEACHER',
    authorName: 'Leila Mansour',
    category: 'LANGAGE',
    title,
    content: 'Raconte une histoire de bout en bout.',
    observedAt: '2026-10-14T23:30:00.000Z',
    visibleToParent: false,
    batchId: null,
    media: [],
    canChange: true,
    ...rest,
  };
}

const TALE = observation('o1', 'Raconte une histoire');

interface School {
  items?: Observation[];
  total?: number;
  pupils?: () => unknown;
  /** An answer other than the usual one to what is written. */
  onWrite?: () => unknown;
}

function openSchool({
  items = [TALE],
  total = items.length,
  pupils = () => ({ items: [LINA, OMAR, ELYES], total: 3 }),
  onWrite,
}: School = {}) {
  let sentFiles = 0;
  return fakeSchoolApi({
    '/api/observations/feed': () => ({ items, total }),
    '/api/observations': () => onWrite?.() ?? TALE,
    '/api/observations/bulk': () => onWrite?.() ?? { batchId: 'b1', created: 2 },
    '/api/observations/o1': () => (onWrite ? onWrite() : null),
    '/api/observations/media-upload-url': () => {
      sentFiles += 1;
      const isPhoto = sentFiles === 1;
      return {
        uploadUrl: 'https://storage.example.test/next-file',
        finalUrl: isPhoto ? PHOTO : FILM,
        kind: isPhoto ? 'PHOTO' : 'VIDEO',
        expiresIn: 60,
      };
    },
    '/next-file': () => null,
    '/api/students/directory': pupils,
    '/api/classes': () => ({ items: CLASSES, total: CLASSES.length }),
  });
}

function openPage() {
  renderScreen(
    <>
      <ObservationsPage />
      <Toaster />
    </>,
  );
}

/** What was sent to the API, in order; the files apart. */
function sent() {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method && init.method !== 'GET')
    .filter(([url]) => String(url).startsWith('/api/') && !String(url).endsWith('upload-url'))
    .map(([url, init]) => ({
      to: `${init?.method} ${String(url)}`,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}

/** The region of the toasts is an alert too, empty most of the time. */
async function hearAlert(text: string) {
  await waitFor(() => {
    const heard = screen.getAllByRole('alert').map((alert) => alert.textContent);
    expect(heard.join(' | ')).toContain(text);
  });
}

const press = async (name: string) => userEvent.click(await named(userEvent, name));
const open = async (name: string) => userEvent.click(await named(userEvent, name));
const inDialog = () => within(screen.getByRole('dialog'));

function type(label: string | RegExp, value: string) {
  fireEvent.change(inDialog().getByLabelText(label), { target: { value } });
}

async function choosePupil(typed: string, option: string) {
  await userEvent.click(inDialog().getByRole('combobox', { name: 'Élève' }));
  await userEvent.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), typed);
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  // Half past midnight on Thursday 15 October in Tunis; still Wednesday in London.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-14T23:30:00.000Z') });
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  signIn('TEACHER');
});

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('The observations the staff reads', () => {
  it('say who, when at the school, by whom, and the whole text', async () => {
    openSchool({
      items: [
        { ...TALE, media: [{ id: 'm1', kind: 'PHOTO', url: PHOTO }] },
        observation('o2', 'Dessin', { visibleToParent: true }),
      ],
    });
    openPage();

    const card = within(await screen.findByRole('article', { name: 'Raconte une histoire' }));
    expect(card.getByText('Lina Ben Ali')).toBeTruthy();
    expect(card.getByText(/15 octobre 2026.*00:30.*Leila Mansour/)).toBeTruthy();
    expect(card.getByText('Raconte une histoire de bout en bout.')).toBeTruthy();
    expect(card.getByRole('link', { name: /Photo 1/ }).getAttribute('href')).toBe(PHOTO);
    expect(card.getByText("Réservée à l'équipe")).toBeTruthy();
    const shared = within(screen.getByRole('article', { name: 'Dessin' }));
    expect(shared.getByText('Visible par les parents')).toBeTruthy();
  });

  it('come by pages, with how many there are in all', async () => {
    const requested = openSchool({ total: 60 });
    openPage();
    expect(await screen.findByText('60 observations')).toBeTruthy();

    await press('Suivant');
    await waitFor(() => expect(requested.at(-1)).toMatch(/[?&]page=2(&|$)/));
  });

  it('are found by class and by category, from the first page', async () => {
    const requested = openSchool({ total: 60 });
    openPage();
    await screen.findByText('60 observations');
    await press('Suivant');

    await userEvent.selectOptions(screen.getByLabelText('Classe'), 'c2');
    await waitFor(() => expect(requested.at(-1)).toContain('classId=c2'));
    expect(requested.at(-1)).toMatch(/[?&]page=1(&|$)/);

    await userEvent.selectOptions(screen.getByLabelText('Catégorie'), 'SOCIAL');
    await waitFor(() => expect(requested.at(-1)).toContain('category=SOCIAL'));
    expect(requested.at(-1)).toContain('classId=c2');
  });

  it('can be asked for again when they could not be loaded', async () => {
    let isDown = true;
    fakeSchoolApi({
      '/api/classes': () => ({ items: CLASSES, total: 2 }),
      '/api/observations/feed': () => (isDown ? refuse(503) : { items: [TALE], total: 1 }),
    });
    openPage();
    await hearAlert('Impossible de charger les observations.');

    isDown = false;
    await press('Réessayer');
    expect(await screen.findByRole('article', { name: 'Raconte une histoire' })).toBeTruthy();
  });

  it('are changed only by their author and the direction, and written only by those who teach', async () => {
    openSchool({ items: [{ ...TALE, canChange: false }] });
    signIn('STAFF');
    openPage();

    await screen.findByRole('article', { name: 'Raconte une histoire' });
    expect(screen.queryAllByRole('button')).toEqual([]);
  });
});

describe('An observation already written', () => {
  it('is shown to the parents once confirmed, since they are told at once', async () => {
    openSchool({ onWrite: () => TALE });
    openPage();
    await open('Rendre visible aux parents : Raconte une histoire');
    expect(inDialog().getByText(/sur Lina Ben Ali : ses parents sont prévenus/)).toBeTruthy();
    expect(sent()).toEqual([]);

    await press('Rendre visible');
    expect(await screen.findByText('Observation visible par les parents.')).toBeTruthy();
    expect(sent()).toEqual([{ to: 'PATCH /api/observations/o1', body: { visibleToParent: true } }]);
  });

  it('is hidden from the parents again', async () => {
    openSchool({ items: [{ ...TALE, visibleToParent: true }], onWrite: () => TALE });
    openPage();
    await open('Masquer aux parents : Raconte une histoire');
    await press('Masquer');

    expect(await screen.findByText('Observation masquée aux parents.')).toBeTruthy();
    expect(sent()).toEqual([
      { to: 'PATCH /api/observations/o1', body: { visibleToParent: false } },
    ]);
  });

  it('is corrected: only what changed is sent', async () => {
    openSchool({ onWrite: () => TALE });
    openPage();
    await open('Modifier : Raconte une histoire');
    type(/Titre/, 'Raconte et invente');
    await press('Enregistrer');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent()).toEqual([
      { to: 'PATCH /api/observations/o1', body: { title: 'Raconte et invente' } },
    ]);
  });

  it('keeps the correction on the screen when it is not saved, with the reason', async () => {
    openSchool({ onWrite: () => refuse(403) });
    openPage();
    await open('Modifier : Raconte une histoire');
    type(/Titre/, 'Raconte et invente');
    await press('Enregistrer');

    await hearAlert("L'observation n'est pas enregistrée.");
    expect(inDialog().getByLabelText<HTMLInputElement>(/Titre/).value).toBe('Raconte et invente');
  });

  it('is removed once confirmed, and stays when the removal fails', async () => {
    let isDown = true;
    openSchool({ onWrite: () => (isDown ? refuse(503) : null) });
    openPage();
    await open('Supprimer : Raconte une histoire');
    expect(sent()).toEqual([]);
    await press('Supprimer');
    expect(await screen.findByText(/^L'observation n'est pas supprimée\./)).toBeTruthy();

    isDown = false;
    await press('Supprimer');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent().map(({ to }) => to)).toEqual([
      'DELETE /api/observations/o1',
      'DELETE /api/observations/o1',
    ]);
  });
});

describe('A new observation', () => {
  it('is about any pupil of the school, at the time of the school', async () => {
    openSchool({ items: [] });
    openPage();
    await screen.findByText('Aucune observation');
    await press('Nouvelle observation');
    expect(inDialog().getByLabelText<HTMLInputElement>(/Observé le/).value).toBe(
      '2026-10-15T00:30',
    );
    await choosePupil('zouari', 'Élyes Zouari Classe c2');
    type(/Titre/, 'Langage');
    type(/^Observation/, 'Raconte une histoire');
    type(/Observé le/, '2026-10-14T09:00');
    await press('Créer');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent()).toEqual([
      {
        to: 'POST /api/observations',
        body: {
          studentId: 's2',
          category: 'LANGAGE',
          title: 'Langage',
          content: 'Raconte une histoire',
          observedAt: '2026-10-14T08:00:00.000Z',
          visibleToParent: false,
          media: [],
        },
      },
    ]);
  });

  it('is about the pupils ticked in a class, and keeps the photos and films already added', async () => {
    browserThatDraws();
    openSchool({ items: [] });
    openPage();
    await screen.findByText('Aucune observation');
    await press('Nouvelle observation');
    await userEvent.upload(inDialog().getByLabelText('Ajouter des photos ou des films'), [
      new File(['1'], '1.jpg', { type: 'image/jpeg' }),
      new File(['2'], '2.mp4', { type: 'video/mp4' }),
    ]);
    expect(await inDialog().findByRole('button', { name: 'Retirer le film 2' })).toBeTruthy();

    await press('Plusieurs élèves');
    await waitFor(() =>
      expect(inDialog().getByLabelText<HTMLSelectElement>(/Classe/).disabled).toBe(false),
    );
    await userEvent.selectOptions(inDialog().getByLabelText(/Classe/), 'c1');
    expect(inDialog().getByRole('checkbox', { name: 'Lina Ben Ali' })).toBeChecked();
    expect(inDialog().getByRole('checkbox', { name: 'Omar Mejri' })).toBeChecked();
    expect(inDialog().queryByRole('checkbox', { name: 'Élyes Zouari' })).toBeNull();
    type(/Titre/, 'Jeu collectif');
    type(/^Observation/, 'Partage le ballon.');
    await userEvent.click(inDialog().getByRole('checkbox', { name: 'Visible par les parents' }));
    await press('Créer');

    expect(await screen.findByText('2 observations créées.')).toBeTruthy();
    expect(sent()).toEqual([
      {
        to: 'POST /api/observations/bulk',
        body: {
          studentIds: ['s1', 's3'],
          category: 'LANGAGE',
          title: 'Jeu collectif',
          content: 'Partage le ballon.',
          observedAt: '2026-10-14T23:30:00.000Z',
          visibleToParent: true,
          media: [
            { kind: 'PHOTO', url: PHOTO },
            { kind: 'VIDEO', url: FILM },
          ],
        },
      },
    ]);
  });

  it('stays in the form when it is not saved, with the reason', async () => {
    openSchool({ items: [], onWrite: () => refuse(503) });
    openPage();
    await screen.findByText('Aucune observation');
    await press('Nouvelle observation');
    await choosePupil('lina', 'Lina Ben Ali Classe c1');
    type(/Titre/, 'Langage');
    type(/^Observation/, 'Raconte une histoire');
    await press('Créer');

    await hearAlert("L'observation n'est pas enregistrée.");
    expect(inDialog().getByLabelText<HTMLInputElement>(/Titre/).value).toBe('Langage');
  });

  it('says what is missing before it is sent', async () => {
    openSchool({ items: [] });
    openPage();
    await screen.findByText('Aucune observation');
    await press('Nouvelle observation');
    await press('Créer');
    await inDialog().findAllByRole('alert');
    for (const label of ['Élève', 'Titre', 'Observation']) {
      expect(inDialog().getByLabelText(label)).toHaveAccessibleDescription(
        'Ce champ est obligatoire.',
      );
    }

    await press('Plusieurs élèves');
    await press('Créer');
    await waitFor(() =>
      expect(inDialog().getByLabelText('Classe')).toHaveAccessibleDescription(
        'Ce champ est obligatoire.',
      ),
    );
    await waitFor(() =>
      expect(inDialog().getByLabelText<HTMLSelectElement>(/Classe/).disabled).toBe(false),
    );
    await userEvent.selectOptions(inDialog().getByLabelText(/Classe/), 'c1');
    await press('Tout décocher');
    await press('Créer');
    expect(await inDialog().findByText('Choisissez au moins un élément.')).toBeTruthy();
    expect(sent()).toEqual([]);
  });

  it('says when the pupils of a group could not be loaded, and asks for them again', async () => {
    let isDown = true;
    openSchool({
      items: [],
      pupils: () => (isDown ? refuse(503) : { items: [LINA], total: 1 }),
    });
    openPage();
    await screen.findByText('Aucune observation');
    await press('Nouvelle observation');
    await press('Plusieurs élèves');
    await hearAlert('Impossible de charger les élèves.');

    isDown = false;
    await press('Réessayer');
    await waitFor(() =>
      expect(inDialog().getByLabelText<HTMLSelectElement>(/Classe/).disabled).toBe(false),
    );
    await userEvent.selectOptions(inDialog().getByLabelText(/Classe/), 'c1');
    expect(inDialog().getByRole('checkbox', { name: 'Lina Ben Ali' })).toBeChecked();
  });
});
