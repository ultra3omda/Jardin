import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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
import type { Activity } from '@/lib/api/activities';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { browserThatDraws } from '@/lib/test-utils/browser-that-draws';
import { named } from '@/lib/test-utils/row-menu';
import ActivitiesPage from '../page';

const PHOTO = 'https://assets.example.test/activity-reports/t1/a1/photo.jpg';

const REPORT = {
  title: 'Une belle sortie',
  summary: 'Les enfants ont vu les lions.',
  photoUrls: [PHOTO],
  visibleToParent: true,
  generatedAt: '2026-10-14T15:00:00.000Z',
};

function activity(id: string, name: string, rest: Partial<Activity> = {}): Activity {
  return {
    id,
    name,
    description: null,
    category: 'OUTING',
    scheduledAt: null,
    durationMin: null,
    location: null,
    responsibleUserId: null,
    responsibleName: null,
    classId: null,
    className: null,
    participantCount: 0,
    report: null,
    createdAt: '',
    updatedAt: '',
    ...rest,
  };
}

/** On Wednesday 14 October 2026, at half past two in the afternoon in Tunisia. */
const ZOO = activity('a1', 'Sortie au zoo', {
  scheduledAt: '2026-10-14T13:30:00.000Z',
  durationMin: 90,
  classId: 'c1',
  className: 'Petite section',
  participantCount: 2,
});

const LINA = { id: 'p1', studentId: 's1', studentName: 'Lina Bouzid' };

interface School {
  items?: Activity[];
  total?: number;
  report?: () => unknown;
  participants?: () => unknown;
  /** An answer other than the usual one to what is written. */
  onWrite?: () => unknown;
}

function openSchool({
  items = [ZOO],
  total = items.length,
  report,
  participants = () => [LINA],
  onWrite,
}: School = {}) {
  const write = () => onWrite?.() ?? ZOO;
  let photosTaken = 0;
  return fakeSchoolApi({
    '/api/activities': ({ searchParams }, init) => {
      if (init?.method === 'POST') return write();
      const search = searchParams.get('search') ?? '';
      const found = items.filter(({ name }) => name.toLowerCase().includes(search));
      return { items: found, total: found.length && total };
    },
    '/api/activities/a1': (_url, init) => (init?.method === 'DELETE' ? null : write()),
    '/api/activities/a1/participations': (_url, init) =>
      init?.method === 'POST' ? write() : participants(),
    '/api/activities/a1/participations/s1': () => null,
    '/api/activities/a1/participations/fill-from-attendance': write,
    '/api/activities/a1/report': (_url, init) =>
      init?.method === 'POST' ? write() : (report?.() ?? null),
    '/api/activities/a1/report/pdf': () => 'the file',
    '/api/activities/a1/report/photo-upload-url': () => ({
      uploadUrl: 'https://storage.example.test/next-photo',
      finalUrl: PHOTO,
      expiresIn: 60,
    }),
    // The storage takes the first photo, then stops answering.
    '/next-photo': () => (photosTaken++ === 0 ? null : refuse(500)),
    '/api/teachers': () => ({ items: [], total: 0 }),
    '/api/classes': () => ({
      items: [{ id: 'c1', name: 'Petite section', level: 'PS', schoolYear: '2026-2027' }],
      total: 1,
    }),
    '/api/students/directory': () => ({
      items: [pupil('s1', 'Lina', 'Bouzid'), pupil('s2', 'Omar', 'Ayari')],
      total: 2,
    }),
  });
}

/** What was sent to the API, in order. */
function sent() {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method && init.method !== 'GET')
    .map(([url, init]) => ({
      to: `${init?.method} ${String(url)}`,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }));
}

const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const open = async (name: string | RegExp) => userEvent.click(await named(userEvent, name));

/** Two clicks before the page is drawn again, as with a double click on a slow computer. */
function clickTwice(button: HTMLElement) {
  fireEvent.click(button);
  fireEvent.click(button);
}

describe('The activities page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T09:00:00.000Z') });
    useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
    signIn('SCHOOL_ADMIN');
  });

  afterEach(() => {
    closeSchool();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('writing an activity', () => {
    it('needs a name only: the fields left empty are not sent', async () => {
      openSchool({ items: [] });
      renderScreen(<ActivitiesPage />);

      await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle activité' }));
      await userEvent.type(screen.getByLabelText(/^Nom/), 'Chorale');
      await press('Créer');

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(sent()).toEqual([
        { to: 'POST /api/activities', body: { name: 'Chorale', category: 'OTHER' } },
      ]);
    });

    it('is created once, even when the button is clicked twice in a row', async () => {
      openSchool({ items: [] });
      renderScreen(<ActivitiesPage />);

      await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle activité' }));
      await userEvent.type(screen.getByLabelText(/^Nom/), 'Chorale');
      clickTwice(screen.getByRole('button', { name: 'Créer' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(sent()).toHaveLength(1);
    });

    it('takes the time typed as the one of the school', async () => {
      openSchool({ items: [] });
      renderScreen(<ActivitiesPage />);

      await userEvent.click(await screen.findByRole('button', { name: 'Nouvelle activité' }));
      await userEvent.type(screen.getByLabelText(/^Nom/), 'Cirque');
      fireEvent.change(screen.getByLabelText(/^Date et heure/), {
        target: { value: '2026-10-20T14:30' },
      });
      await press('Créer');

      await waitFor(() => expect(sent()).toHaveLength(1));
      expect(sent()[0]?.body).toMatchObject({ scheduledAt: '2026-10-20T13:30:00.000Z' });
    });

    it('can take the date and the duration away', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      await open('Modifier : Sortie au zoo');
      const date = screen.getByLabelText(/^Date et heure/);
      expect(date).toHaveValue('2026-10-14T14:30');
      fireEvent.change(date, { target: { value: '' } });
      await userEvent.clear(screen.getByLabelText(/^Durée/));
      await press('Enregistrer');

      await waitFor(() => expect(sent()).toHaveLength(1));
      expect(sent()[0]).toMatchObject({ to: 'PATCH /api/activities/a1' });
      expect(sent()[0]!.body).toEqual({ scheduledAt: null, durationMin: null });
    });

    it('keeps what was typed when it cannot be saved, and says so', async () => {
      openSchool({ onWrite: () => refuse(500) });
      renderScreen(<ActivitiesPage />);

      await open('Modifier : Sortie au zoo');
      await userEvent.type(screen.getByLabelText(/^Lieu/), 'Belvédère');
      await press('Enregistrer');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "L'activité n'est pas enregistrée",
      );
      expect(screen.getByLabelText(/^Lieu/)).toHaveValue('Belvédère');
    });

    it('names who runs it to a teacher, who may only propose themselves', async () => {
      signIn('TEACHER', 'u9');
      openSchool({ items: [{ ...ZOO, responsibleUserId: 'u7', responsibleName: 'Karim Sassi' }] });
      renderScreen(<ActivitiesPage />);

      await open('Modifier : Sortie au zoo');
      const who = screen.getByLabelText(/^Responsable/);
      expect(who).toHaveDisplayValue('Karim Sassi');
      await userEvent.selectOptions(who, 'Test TEACHER');
      await press('Enregistrer');

      await waitFor(() => expect(sent()).toHaveLength(1));
      expect(sent()[0]?.body).toMatchObject({ responsibleUserId: 'u9' });
    });

    it('asks before it deletes one', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      await open('Supprimer : Sortie au zoo');
      expect(sent()).toEqual([]);
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }),
      );

      await waitFor(() =>
        expect(sent()).toEqual([{ to: 'DELETE /api/activities/a1', body: undefined }]),
      );
    });

    it('deletes it once: a second request would answer that there is nothing to delete', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      await open('Supprimer : Sortie au zoo');
      clickTwice(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(sent()).toHaveLength(1);
    });
  });

  describe('the list', () => {
    it('names the type of an activity in words beside a line icon, without an emoji', async () => {
      openSchool({ items: [ZOO, { ...ZOO, id: 'a2', name: 'Atelier libre', category: 'OTHER' }] });
      renderScreen(<ActivitiesPage />);

      const card = await screen.findByRole('article', { name: 'Atelier libre' });
      const type = screen.getByRole('heading', { level: 2, name: 'Autre' });
      const icon = type.querySelector('svg');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
      expect(icon?.parentElement).toHaveClass('bg-sunken', 'text-muted-foreground');
      expect(type.innerHTML + card.innerHTML).not.toMatch(/category-\d/);
      expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
    });

    it('gives the day and the hour of the school', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      const card = await screen.findByRole('article', { name: 'Sortie au zoo' });

      expect(card).toHaveTextContent('mercredi 14 oct. 2026, 14:30, 90 min');
    });

    it('goes from page to page, with the total', async () => {
      const requested = openSchool({ total: 70 });
      renderScreen(<ActivitiesPage />);

      expect(await screen.findByText('70 activités')).toBeInTheDocument();
      await press('Suivant');

      await waitFor(() => expect(requested.at(-1)).toMatch(/[?&]page=2\b/));
      expect(await screen.findByText('Page 2 sur 2')).toBeInTheDocument();
    });

    it('is searched by name, from the first page', async () => {
      const requested = openSchool({ total: 70 });
      renderScreen(<ActivitiesPage />);
      await open('Suivant');

      const search = screen.getByRole('searchbox', { name: 'Rechercher une activité' });
      await userEvent.type(search, 'zoo');

      await waitFor(() => {
        const { searchParams } = new URL(requested.at(-1)!, 'http://school.test');
        expect([searchParams.get('search'), searchParams.get('page')]).toEqual(['zoo', '1']);
      });
      expect(search).toHaveFocus();
    });

    it('says when nothing has that name', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      await userEvent.type(await screen.findByRole('searchbox'), 'piscine');

      expect(await screen.findByText(/« piscine »/)).toBeInTheDocument();
    });
  });

  describe('for a parent', () => {
    beforeEach(() => signIn('PARENT'));

    it('opens the report of an activity their child took part in', async () => {
      const requested = openSchool({
        items: [{ ...ZOO, report: REPORT }, activity('a2', 'Atelier peinture')],
      });
      renderScreen(<ActivitiesPage />);

      await open('Voir le rapport : Sortie au zoo');

      const report = screen.getByRole('dialog', { name: 'Une belle sortie' });
      expect(report).toHaveTextContent('Les enfants ont vu les lions.');
      expect(within(report).getByRole('img')).toHaveAttribute('src', PHOTO);
      expect(screen.queryByRole('button', { name: /Atelier peinture/ })).toBeNull();
      // All of it came with the list: one request, whatever the number of activities.
      expect(requested.filter((url) => url.includes('/activities'))).toHaveLength(1);
    });

    it('downloads its PDF', async () => {
      URL.createObjectURL = vi.fn(() => 'blob:report');
      URL.revokeObjectURL = vi.fn();
      const download = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
      const requested = openSchool({ items: [{ ...ZOO, report: REPORT }] });
      renderScreen(<ActivitiesPage />);

      await open('Voir le rapport : Sortie au zoo');
      await press('Télécharger le PDF');

      await waitFor(() => expect(download).toHaveBeenCalledOnce());
      expect(requested.at(-1)).toBe('/api/activities/a1/report/pdf');
      expect(download.mock.instances[0]).toMatchObject({ download: 'Rapport - Sortie au zoo.pdf' });
    });

    it('names the PDF in the language of the page', async () => {
      URL.createObjectURL = vi.fn(() => 'blob:report');
      URL.revokeObjectURL = vi.fn();
      const download = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
      openSchool({ items: [{ ...ZOO, report: REPORT }] });
      renderScreen(<ActivitiesPage />, 'en');

      await open(/Sortie au zoo/);
      await press('Download the PDF');

      await waitFor(() => expect(download).toHaveBeenCalledOnce());
      expect(download.mock.instances[0]).toMatchObject({ download: 'Report - Sortie au zoo.pdf' });
    });

    it('offers nothing to change', async () => {
      openSchool({ items: [{ ...ZOO, report: REPORT }] });
      renderScreen(<ActivitiesPage />);
      const card = await screen.findByRole('article', { name: 'Sortie au zoo' });

      expect(within(card).getAllByRole('button')).toHaveLength(1);
      expect(screen.queryByRole('button', { name: 'Nouvelle activité' })).toBeNull();
    });
  });

  describe('the report', () => {
    beforeEach(() => signIn('TEACHER'));

    it('is written when there is none yet', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      await open('Écrire le rapport : Sortie au zoo');
      await userEvent.type(await screen.findByLabelText(/^Titre/), 'Une belle sortie');
      await userEvent.type(screen.getByLabelText(/^Résumé/), 'Les lions !');
      await press('Enregistrer');

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(sent()).toEqual([
        {
          to: 'POST /api/activities/a1/report',
          body: {
            title: 'Une belle sortie',
            summary: 'Les lions !',
            photoUrls: [],
            visibleToParent: true,
          },
        },
      ]);
    });

    it('cannot be replaced by an empty one when it could not be loaded', async () => {
      openSchool({ items: [{ ...ZOO, report: REPORT }], report: () => refuse(500) });
      renderScreen(<ActivitiesPage />);

      await open('Rapport : Sortie au zoo');

      expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Enregistrer' })).toBeNull();
    });

    it('stays on the screen when it is not saved', async () => {
      openSchool({
        items: [{ ...ZOO, report: REPORT }],
        report: () => ({ id: 'r1', activityId: 'a1', ...REPORT }),
        onWrite: () => refuse(503),
      });
      renderScreen(<ActivitiesPage />);

      await open('Rapport : Sortie au zoo');
      await userEvent.type(await screen.findByLabelText(/^Résumé/), ' Et des singes.');
      await press('Enregistrer');

      expect(await screen.findByRole('alert')).toHaveTextContent("Le rapport n'est pas enregistré");
      expect(screen.getByLabelText(/^Résumé/)).toHaveValue(
        'Les enfants ont vu les lions. Et des singes.',
      );
    });

    it('keeps the photos already sent when the next one fails', async () => {
      browserThatDraws();
      openSchool();
      renderScreen(<ActivitiesPage />);
      const photo = (name: string) => new File(['…'], name, { type: 'image/jpeg' });

      await open('Écrire le rapport : Sortie au zoo');
      await userEvent.upload(await screen.findByLabelText('Ajouter des photos'), [
        photo('1.jpg'),
        photo('2.jpg'),
      ]);

      expect(await screen.findByRole('alert')).toHaveTextContent("Un fichier n'est pas envoyé");
      expect(screen.getByRole('img', { name: 'Photo 1' })).toHaveAttribute('src', PHOTO);
      await press('Retirer la photo 1');
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('says that nobody will read it as long as no pupil takes part', async () => {
      openSchool({ items: [{ ...ZOO, participantCount: 0 }] });
      renderScreen(<ActivitiesPage />);

      await open('Écrire le rapport : Sortie au zoo');

      expect(await screen.findByText(/aucun élève n'est inscrit/i)).toBeInTheDocument();
    });
  });

  describe('those who take part', () => {
    beforeEach(() => signIn('TEACHER'));

    async function chooseOmar() {
      await userEvent.click(await screen.findByRole('combobox', { name: /élève/i }));
      await userEvent.type(screen.getByLabelText('Rechercher un élève'), 'omar');
      await userEvent.click(await screen.findByRole('option', { name: /Omar Ayari/ }));
    }

    it('come from the roll call of that day, and the late ones are counted', async () => {
      const filled = { items: [LINA], total: 3, present: 2, late: 1, added: 3 };
      openSchool({ onWrite: () => filled });
      renderScreen(<ActivitiesPage />);

      await open('Participants : Sortie au zoo');
      expect(screen.getByLabelText("Jour de l'appel")).toHaveValue('2026-10-14');
      await press('Inscrire les présents');

      expect(await screen.findByRole('status')).toHaveTextContent(
        '3 élèves inscrits. Dont 1 en retard ce jour-là.',
      );
      expect(sent()[0]?.to).toBe(
        'POST /api/activities/a1/participations/fill-from-attendance?date=2026-10-14',
      );
    });

    it('keep the day and the pupil that were chosen as long as the answer is awaited', async () => {
      let answer: (filled: unknown) => void = () => undefined;
      openSchool({
        onWrite: () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      });
      renderScreen(<ActivitiesPage />);

      await open('Participants : Sortie au zoo');
      await press('Inscrire les présents');
      expect(screen.getByLabelText("Jour de l'appel")).toBeDisabled();
      answer({ items: [LINA], total: 1, present: 1, late: 0, added: 1 });
      expect(await screen.findByText('1 élève inscrit.')).toBeInTheDocument();
      expect(screen.getByLabelText("Jour de l'appel")).toBeEnabled();

      await chooseOmar();
      await press('Inscrire');
      expect(screen.getByRole('combobox', { name: /élève/i })).toBeDisabled();
      answer(LINA);
      await waitFor(() => expect(screen.getByRole('combobox', { name: /élève/i })).toBeEnabled());
    });

    it('are not said to be nobody when they could not be loaded', async () => {
      let isDown = true;
      openSchool({ participants: () => (isDown ? refuse(500) : [LINA]) });
      renderScreen(<ActivitiesPage />);

      await open('Participants : Sortie au zoo');
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Impossible de charger les participants.',
      );
      expect(screen.queryByText(/aucun/i)).not.toBeInTheDocument();

      isDown = false;
      await press('Réessayer');
      expect(await screen.findByText('Lina Bouzid')).toBeInTheDocument();
    });

    it('stay as they were when the roll call was not taken', async () => {
      openSchool({ onWrite: () => refuse(400) });
      renderScreen(<ActivitiesPage />);

      await open('Participants : Sortie au zoo');
      await press('Inscrire les présents');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "Les présents n'ont pas été inscrits",
      );
      expect(screen.getByText('Lina Bouzid')).toBeInTheDocument();
    });

    it('are also added one by one', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      await open('Participants : Sortie au zoo');
      await chooseOmar();
      await press('Inscrire');

      await waitFor(() =>
        expect(sent()).toEqual([
          { to: 'POST /api/activities/a1/participations', body: { studentId: 's2' } },
        ]),
      );
    });

    it('are added and removed once, even when the button is clicked twice in a row', async () => {
      openSchool();
      renderScreen(<ActivitiesPage />);

      await open('Participants : Sortie au zoo');
      await chooseOmar();
      clickTwice(screen.getByRole('button', { name: 'Inscrire' }));
      // The list is empty again: the pupil is added, and another one can be chosen.
      await waitFor(() => expect(screen.getByRole('combobox')).not.toHaveTextContent('Omar'));
      clickTwice(screen.getByRole('button', { name: 'Retirer : Lina Bouzid' }));
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Retirer : Lina Bouzid' })).toBeEnabled(),
      );

      expect(sent().map(({ to }) => to)).toEqual([
        'POST /api/activities/a1/participations',
        'DELETE /api/activities/a1/participations/s1',
      ]);
    });
  });
});
