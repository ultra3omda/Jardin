import { DEFAULT_BRAND } from '@ecole-saas/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { closeSchool, pupil, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { browserThatDraws } from '@/lib/test-utils/browser-that-draws';

import ActivitiesPage from '../activities/page';
import AnnouncementsPage from '../announcements/page';
import HomeworkPage from '../homework/page';
import JournalPage from '../journal/page';
import ObservationsPage from '../observations/page';
import BrandingSettingsPage from '../settings/branding/page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

/**
 * Anybody enters a demo school, and everybody can open its files: the API takes none from there.
 * Each screen says so, keeps what was typed, and saves it without the file.
 */
const REFUSAL =
  "Cette école de démonstration n'accepte pas de fichiers. Dans la vôtre, vous pourrez en ajouter.";

const TODAY = '2026-10-15';
const CLASS = { id: 'c1', name: 'CP A', level: 'CP', schoolYear: '2026-2027' };
const PHOTO = new File(['…'], 'photo.jpg', { type: 'image/jpeg' });
const PDF = new File(['%PDF'], 'fiche.pdf', { type: 'application/pdf' });
const LOGO = new File(['…'], 'logo.png', { type: 'image/png' });

const listOf = (...items: unknown[]) => ({ items, total: items.length, page: 1, pageSize: 25 });

const ZOO = {
  id: 'a1',
  name: 'Sortie au zoo',
  category: 'OUTING',
  participantCount: 1,
  report: null,
};
const DAY = { id: 'e1', studentId: 's1', studentName: 'Lina Ben Ali', date: TODAY, meals: 'Rien' };

const LISTS = {
  'GET /api/classes': () => listOf(CLASS),
  'GET /api/subjects': () => listOf(),
  'GET /api/teachers': () => listOf(),
  'GET /api/students/directory': () => listOf(pupil('s1', 'Lina', 'Ben Ali')),
  'GET /api/homework': () => listOf(),
  'GET /api/observations/feed': () => listOf(),
  'GET /api/activities': () => listOf(ZOO),
  'GET /api/activities/a1/report': () => null,
  'GET /api/activities/a1/participations': () => [],
  'GET /api/announcements': () => listOf(),
  'GET /api/journal': () => listOf(DAY),
  'GET /api/admin/tenant/branding': () => DEFAULT_BRAND,
};

/** Takes everything that is written, and no file. */
function demoSchool(): SentRequest[] {
  const sent = fakeSchoolRoutes(LISTS);
  const read = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const answer = await read(input, init);
    if (!init?.method || init.method === 'GET') return answer;
    if (!String(input).endsWith('upload-url')) return new Response('{}');
    return new Response(JSON.stringify(refuseWith(403, 'DEMO_TAKES_NO_FILE').body), {
      status: 403,
    });
  });
  return sent;
}

/** What was written, the requests for a link apart: `POST /api/homework`, and what it says. */
const written = (sent: SentRequest[]) =>
  sent
    .filter(({ method, path }) => method !== 'GET' && !path.endsWith('upload-url'))
    .map(({ method, path, body }) => ({ to: `${method} ${path}`, body }));

/** The window that is open, else the page. */
const form = () => within(screen.queryByRole('dialog') ?? document.body);
const press = async (name: string) => userEvent.click(await form().findByRole('button', { name }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(form().getByLabelText(label), { target: { value } });
const pick = async (label: RegExp, value: string) =>
  userEvent.selectOptions(await form().findByLabelText(label), value);

async function tryFile(label: string | RegExp, file: File) {
  const shown = vi.spyOn(Element.prototype, 'scrollIntoView');
  await userEvent.upload(await form().findByLabelText(label), file);
  await waitFor(() => {
    const alerts = form().getAllByRole('alert');
    expect(alerts.map((alert) => alert.textContent).join(' ')).toContain(REFUSAL);
  });
  // It comes under the button just pressed, often the last line above the bar of the window.
  expect(shown.mock.contexts.at(-1)).toHaveTextContent(REFUSAL);
}

async function choosePupil() {
  await userEvent.click(form().getByRole('combobox', { name: 'Élève' }));
  await userEvent.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), 'lina');
  await userEvent.click(await screen.findByRole('option', { name: /Lina Ben Ali/ }));
}

interface Screen {
  what: string;
  page: ReactElement;
  /** Fills in the form, tries the file in the middle of it, then saves. */
  write: () => Promise<void>;
  saved: { to: string; body: object };
}

const SCREENS: Screen[] = [
  {
    what: 'a homework',
    page: <HomeworkPage />,
    write: async () => {
      await press('Nouveau devoir');
      await pick(/Classe/, 'c1');
      type(/Titre/, 'Lecture');
      await tryFile('Joindre un fichier', PDF);
      type(/Consigne/, 'Lire la page 12.');
      await press('Créer');
    },
    saved: {
      to: 'POST /api/homework',
      body: {
        classId: 'c1',
        title: 'Lecture',
        instructions: 'Lire la page 12.',
        dueDate: '2026-10-22',
      },
    },
  },
  {
    what: 'an observation',
    page: <ObservationsPage />,
    write: async () => {
      await press('Nouvelle observation');
      await choosePupil();
      type(/Titre/, 'Langage');
      await tryFile('Ajouter des photos ou des films', PHOTO);
      type(/^Observation/, 'Raconte une histoire');
      await press('Créer');
    },
    saved: {
      to: 'POST /api/observations',
      body: {
        studentId: 's1',
        category: 'LANGAGE',
        title: 'Langage',
        content: 'Raconte une histoire',
        observedAt: '2026-10-15T08:00:00.000Z',
        visibleToParent: false,
        media: [],
      },
    },
  },
  {
    what: 'the report of an activity',
    page: <ActivitiesPage />,
    write: async () => {
      await press('Écrire le rapport : Sortie au zoo');
      await form().findByLabelText(/^Titre/);
      type(/^Titre/, 'Une belle sortie');
      await tryFile('Ajouter des photos', PHOTO);
      type(/^Résumé/, 'Les lions !');
      await press('Enregistrer');
    },
    saved: {
      to: 'POST /api/activities/a1/report',
      body: {
        title: 'Une belle sortie',
        summary: 'Les lions !',
        photoUrls: [],
        visibleToParent: true,
      },
    },
  },
  {
    what: 'the day of a child',
    page: <JournalPage />,
    write: async () => {
      await press('Modifier : Lina Ben Ali');
      type(/Repas/, 'Tout mangé');
      await tryFile('Photo du jour', PHOTO);
      await press('Enregistrer');
    },
    saved: { to: 'PATCH /api/journal/e1', body: { meals: 'Tout mangé' } },
  },
  {
    // A circular is its document: what was typed goes out as a news instead.
    what: 'an announcement',
    page: <AnnouncementsPage />,
    write: async () => {
      await press('Nouvelle annonce');
      type(/Titre/, 'Réunion de rentrée');
      type(/Message/, 'Elle a lieu à 18 h.');
      await pick(/Type/, 'CIRCULAIRE');
      await tryFile('Joindre un PDF', PDF);
      await pick(/Type/, 'NEWS');
      await press('Publier');
    },
    saved: {
      to: 'POST /api/announcements',
      body: {
        title: 'Réunion de rentrée',
        body: 'Elle a lieu à 18 h.',
        audience: 'ALL',
        kind: 'NEWS',
        attachmentUrl: null,
      },
    },
  },
  {
    what: 'the look of the school',
    page: <BrandingSettingsPage />,
    write: async () => {
      await form().findByLabelText('Couleur principale');
      type('Couleur principale', '#123456');
      await tryFile('Fichier du logo', LOGO);
      await press('Enregistrer');
    },
    saved: { to: 'PATCH /api/admin/tenant/branding', body: { primaryColor: '#123456' } },
  },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T08:00:00.000Z`) });
  browserThatDraws();
  signIn('SCHOOL_ADMIN');
  inSchoolOf('PRIMARY_SCHOOL');
});

afterEach(() => {
  closeSchool();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each(SCREENS)('$what is saved without the file', async ({ page, write, saved }) => {
  const sent = demoSchool();
  renderScreen(page);

  await write();

  // Nothing else left the browser: neither the file, nor a first attempt.
  await waitFor(() => expect(written(sent)).toHaveLength(1));
  expect(written(sent)).toEqual([saved]);
});
