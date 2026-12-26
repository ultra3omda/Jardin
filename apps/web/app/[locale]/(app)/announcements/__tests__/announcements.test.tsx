import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { anAccount, closed } from '@/components/accounts/__tests__/an-account';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import AnnouncementsPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

/** Nine in the morning at the school, eight in universal time. */
const NOW = new Date('2026-12-23T08:00:00Z');
const PDF = 'https://files.school.test/circulaire.pdf';

function announcement(data: Record<string, unknown> = {}) {
  return {
    id: 'a1',
    title: 'Kermesse',
    body: 'Elle a lieu dans la cour.',
    audience: 'PARENTS',
    kind: 'NEWS',
    attachmentUrl: null,
    authorId: 'user-SCHOOL_ADMIN',
    authorName: 'Salma Trabelsi',
    publishAt: '2026-12-20T08:00:00.000Z',
    createdAt: '2026-12-20T08:00:00.000Z',
    updatedAt: '2026-12-20T08:00:00.000Z',
    ...data,
  };
}

const PLANNED = announcement({
  id: 'planned',
  title: 'Fermeture exceptionnelle',
  publishAt: '2027-01-04T07:30:12.345Z',
});

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

/** A school whose list of announcements is this one. */
function schoolWith(items: unknown[], routes: Routes = {}): SentRequest[] {
  return fakeSchoolRoutes({
    'GET /api/announcements': () => ({ items, total: items.length, page: 1, pageSize: 25 }),
    ...routes,
  });
}

const sentBy = (sent: SentRequest[], method: string) =>
  sent.filter((request) => request.method === method);

const card = async (title: string) =>
  within((await screen.findByRole('heading', { name: title })).closest('article')!);

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
  inSchoolOf('PRIMARY_SCHOOL');
});

afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('Announcements', () => {
  describe('writing one', () => {
    const openForm = async () => {
      const user = userEvent.setup();
      renderScreen(<AnnouncementsPage />);
      await user.click(await screen.findByRole('button', { name: /Nouvelle annonce/ }));
      const form = within(screen.getByRole('dialog', { name: 'Nouvelle annonce' }));
      await user.type(form.getByLabelText(/Titre/), 'Réunion de rentrée');
      await user.type(form.getByLabelText(/Message/), 'Elle a lieu à 18 h.');
      return { user, form };
    };

    it('publishes at once when no date is chosen', async () => {
      const sent = schoolWith([], { 'POST /api/announcements': () => announcement() });
      const { user, form } = await openForm();

      await user.selectOptions(form.getByLabelText(/Destinataires/), 'Parents');
      await user.click(form.getByRole('button', { name: 'Publier' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(sentBy(sent, 'POST').map(({ body }) => body)).toEqual([
        {
          title: 'Réunion de rentrée',
          body: 'Elle a lieu à 18 h.',
          audience: 'PARENTS',
          kind: 'NEWS',
          attachmentUrl: null,
        },
      ]);
    });

    it('plans it at the time of the school', async () => {
      const sent = schoolWith([], { 'POST /api/announcements': () => PLANNED });
      const { user, form } = await openForm();

      fireEvent.change(form.getByLabelText(/Date de publication/), {
        target: { value: '2027-01-04T08:30' },
      });
      await user.click(form.getByRole('button', { name: 'Programmer' }));

      await waitFor(() => expect(sentBy(sent, 'POST')).toHaveLength(1));
      expect(sentBy(sent, 'POST')[0]!.body).toMatchObject({
        publishAt: '2027-01-04T07:30:00.000Z',
      });
    });

    it('does not publish at once because of a date that is past', async () => {
      const sent = schoolWith([]);
      const { user, form } = await openForm();

      // Last January instead of the next one: everybody would be told on the spot.
      fireEvent.change(form.getByLabelText(/Date de publication/), {
        target: { value: '2026-01-04T08:30' },
      });
      await user.click(form.getByRole('button', { name: 'Programmer' }));

      expect(await form.findByRole('alert')).toHaveTextContent(/Cette date est passée/);
      expect(sentBy(sent, 'POST')).toEqual([]);
    });

    it('asks for the document of a circular, then sends it', async () => {
      const sent = schoolWith([], {
        'POST /api/announcements': () => announcement(),
        'POST /api/calendar/attachment-upload-url': () => ({
          uploadUrl: 'https://storage.test/signed',
          finalUrl: PDF,
          expiresIn: 300,
        }),
        'PUT https://storage.test/signed': () => null,
      });
      const { user, form } = await openForm();
      await user.selectOptions(form.getByLabelText(/Type/), 'Circulaire (PDF)');
      await user.click(form.getByRole('button', { name: 'Publier' }));
      expect(form.getByRole('group', { name: /Document PDF/ })).toHaveAccessibleDescription(
        'Joignez un document.',
      );

      const file = new File(['%PDF'], 'circulaire.pdf', { type: 'application/pdf' });
      await user.upload(form.getByLabelText('Joindre un PDF'), file);
      expect(await form.findByRole('link', { name: /Ouvrir le document/ })).toHaveAttribute(
        'href',
        PDF,
      );
      await user.click(form.getByRole('button', { name: 'Publier' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      const [created] = sent.filter(({ path }) => path === '/api/announcements').slice(-2);
      expect(created!.body).toMatchObject({ kind: 'CIRCULAIRE', attachmentUrl: PDF });
    });

    it('keeps the text and says in the window why it was refused', async () => {
      const refusal = 'Joignez le document PDF de la circulaire.';
      schoolWith([], {
        'POST /api/announcements': () => refuseWith(400, 'CIRCULAR_NEEDS_DOCUMENT', refusal),
      });
      const { user, form } = await openForm();

      await user.click(form.getByRole('button', { name: 'Publier' }));

      expect(await form.findByRole('alert')).toHaveTextContent(refusal);
      expect(form.getByLabelText(/Message/)).toHaveValue('Elle a lieu à 18 h.');
    });
  });

  describe('correcting one', () => {
    const openForm = async (title: string) => {
      const user = userEvent.setup();
      renderScreen(<AnnouncementsPage />);
      await user.click((await card(title)).getByRole('button', { name: `Modifier : ${title}` }));
      return { user, form: within(screen.getByRole('dialog')) };
    };

    it('shows the planned time of the school, and gives back what was not touched', async () => {
      const sent = schoolWith([PLANNED], { 'PATCH /api/announcements/planned': () => PLANNED });
      const { user, form } = await openForm('Fermeture exceptionnelle');

      expect(form.getByLabelText(/Date de publication/)).toHaveValue('2027-01-04T08:30');
      await user.clear(form.getByLabelText(/Message/));
      await user.type(form.getByLabelText(/Message/), 'Reprise le 5.');
      await user.click(form.getByRole('button', { name: 'Enregistrer' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(sentBy(sent, 'PATCH')[0]!.body).toMatchObject({
        body: 'Reprise le 5.',
        publishAt: PLANNED.publishAt,
      });
    });

    it('is typed from right to left when it is in Arabic', async () => {
      schoolWith([announcement()]);
      const { form } = await openForm('Kermesse');

      expect(form.getByLabelText(/Titre/)).toHaveAttribute('dir', 'auto');
      expect(form.getByLabelText(/Message/)).toHaveAttribute('dir', 'auto');
    });

    it('publishes a planned one at once when its date is taken off', async () => {
      const sent = schoolWith([PLANNED], { 'PATCH /api/announcements/planned': () => PLANNED });
      const { user, form } = await openForm('Fermeture exceptionnelle');

      fireEvent.change(form.getByLabelText(/Date de publication/), { target: { value: '' } });
      await user.click(form.getByRole('button', { name: 'Enregistrer' }));

      await waitFor(() => expect(sentBy(sent, 'PATCH')).toHaveLength(1));
      expect(sentBy(sent, 'PATCH')[0]!.body).toMatchObject({ publishAt: NOW.toISOString() });
    });

    it('leaves the date of a published one alone, and says that nobody is told again', async () => {
      const sent = schoolWith([announcement()], {
        'PATCH /api/announcements/a1': () => announcement(),
      });
      const { user, form } = await openForm('Kermesse');

      expect(form.queryByLabelText(/Date de publication/)).not.toBeInTheDocument();
      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
        /pas de nouvelle notification/,
      );
      await user.click(form.getByRole('button', { name: 'Enregistrer' }));

      await waitFor(() => expect(sentBy(sent, 'PATCH')).toHaveLength(1));
      expect(sentBy(sent, 'PATCH')[0]!.body).not.toHaveProperty('publishAt');
    });

    it('is for the direction and for its author', async () => {
      signIn('TEACHER');
      schoolWith([
        announcement({ id: 'mine', title: 'Sortie au musée', authorId: 'user-TEACHER' }),
        announcement({ id: 'theirs', title: 'Cantine' }),
      ]);
      renderScreen(<AnnouncementsPage />);

      const mine = await card('Sortie au musée');
      const theirs = await card('Cantine');
      expect(mine.getByRole('button', { name: /Modifier/ })).toBeInTheDocument();
      expect(mine.getByRole('button', { name: /Supprimer/ })).toBeInTheDocument();
      expect(theirs.queryByRole('button', { name: /Modifier|Supprimer/ })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Nouvelle annonce/ })).toBeInTheDocument();
    });
  });

  describe('reading them', () => {
    it('tells the planned ones apart, with their day and who they are for', async () => {
      schoolWith([PLANNED, announcement()]);
      renderScreen(<AnnouncementsPage />);

      const planned = await card('Fermeture exceptionnelle');
      expect(planned.getByText('Programmée')).toBeInTheDocument();
      expect(planned.getByText(/04 janv\. 2027.*08:30/)).toBeInTheDocument();
      expect(planned.getByText('Parents')).toBeInTheDocument();
      expect((await card('Kermesse')).queryByText('Programmée')).not.toBeInTheDocument();
    });

    it('opens the rest of a long text, with its line breaks', async () => {
      const lines = Array.from({ length: 12 }, (_, i) => `Ligne ${i + 1}`);
      schoolWith([announcement({ body: lines.join('\n') })]);
      const user = userEvent.setup();
      renderScreen(<AnnouncementsPage />);

      const kermesse = await card('Kermesse');
      expect(kermesse.queryByText(/Ligne 12/)).not.toBeInTheDocument();
      const more = kermesse.getByRole('button', { name: 'Lire la suite de « Kermesse »' });
      expect(more).toHaveAttribute('aria-expanded', 'false');
      await user.click(more);

      expect(kermesse.getByText(/Ligne 12/)).toHaveClass('whitespace-pre-line');
      expect(kermesse.getByRole('button', { name: /Réduire/ })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
    });

    it('lets one in Arabic run from right to left', async () => {
      const inArabic = { title: 'اجتماع الأولياء (CE1)', body: 'الحضور ضروري!' };
      schoolWith([announcement(inArabic)]);
      renderScreen(<AnnouncementsPage />);

      const meeting = await card(inArabic.title);
      for (const text of Object.values(inArabic)) {
        expect(meeting.getByText(text)).toHaveAttribute('dir', 'auto');
      }
    });

    it('keeps its date in order on a page in Arabic', async () => {
      schoolWith([announcement()]);
      renderScreen(<AnnouncementsPage />);

      // It starts with a number, which a page that runs the other way moves to its end.
      expect((await card('Kermesse')).getByText(/\d{2}:\d{2}$/)).toHaveAttribute('dir', 'auto');
    });

    it('shows a parent nothing to manage', async () => {
      signIn('PARENT');
      schoolWith([announcement({ body: 'Court.' })]);
      renderScreen(<AnnouncementsPage />);

      await card('Kermesse');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('only opens a document that is on the web', async () => {
      schoolWith([
        announcement({ kind: 'CIRCULAIRE', attachmentUrl: PDF }),
        announcement({ id: 'old', title: 'Ancienne', attachmentUrl: 'javascript:alert(1)' }),
      ]);
      renderScreen(<AnnouncementsPage />);

      expect((await card('Kermesse')).getByRole('link')).toHaveAttribute('href', PDF);
      expect((await card('Ancienne')).queryByRole('link')).not.toBeInTheDocument();
    });

    it('reaches the ones that do not fit on the first page', async () => {
      const sent = fakeSchoolRoutes({
        'GET /api/announcements': ({ query }) => ({
          items: [announcement({ title: `Annonce de la page ${query.get('page')}` })],
          total: 30,
          page: Number(query.get('page')),
          pageSize: 25,
        }),
      });
      const user = userEvent.setup();
      renderScreen(<AnnouncementsPage />);

      await card('Annonce de la page 1');
      expect(screen.getByText('30 annonces')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Suivant' }));

      await card('Annonce de la page 2');
      expect(sent.at(-1)!.query.get('pageSize')).toBe('25');
    });

    it('does not call a failure an empty list', async () => {
      let isDown = true;
      fakeSchoolRoutes({
        'GET /api/announcements': () =>
          isDown
            ? refuseWith(503, 'DOWN')
            : { items: [announcement()], total: 1, page: 1, pageSize: 25 },
      });
      const user = userEvent.setup();
      renderScreen(<AnnouncementsPage />);

      expect(await screen.findByRole('alert')).toHaveTextContent('charger les annonces');
      expect(screen.queryByText('Aucune annonce')).not.toBeInTheDocument();
      isDown = false;
      await user.click(screen.getByRole('button', { name: 'Réessayer' }));

      await card('Kermesse');
    });
  });

  it('asks before deleting one', async () => {
    const sent = schoolWith([announcement()], { 'DELETE /api/announcements/a1': () => null });
    const user = userEvent.setup();
    renderScreen(<AnnouncementsPage />);

    await user.click((await card('Kermesse')).getByRole('button', { name: /Supprimer/ }));
    expect(sentBy(sent, 'DELETE')).toEqual([]);
    const question = within(screen.getByRole('dialog'));
    await user.click(question.getByRole('button', { name: "Supprimer l'annonce" }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentBy(sent, 'DELETE').map(({ path }) => path)).toEqual(['/api/announcements/a1']);
  });
});

describe('The parents an announcement does not reach', () => {
  const withoutAddress = (id: string, rest = {}) =>
    anAccount(id, 'Salma', { role: 'PARENT', email: `parent-${id}@import.invalid`, ...rest });
  const parents = (...items: unknown[]) => ({
    'GET /api/parents': () => ({ items, total: items.length }),
  });

  it('are counted for the direction, with the way to them', async () => {
    schoolWith(
      [announcement()],
      parents(
        withoutAddress('a'),
        withoutAddress('b'),
        withoutAddress('gone', closed),
        anAccount('karim', 'Karim', { role: 'PARENT' }),
      ),
    );
    renderScreen(<AnnouncementsPage />);

    expect(
      await screen.findByText(
        "2 parents n'ont pas d'adresse e-mail : ils ne reçoivent pas les annonces.",
        { exact: false },
      ),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Voir ces parents' })).toHaveAttribute(
      'href',
      '/parents?email=none',
    );
  });

  it('are not looked for by somebody who cannot give them an address', async () => {
    signIn('TEACHER');
    const sent = schoolWith([announcement()], parents(withoutAddress('a')));
    renderScreen(<AnnouncementsPage />);

    await card('Kermesse');
    expect(sent.filter(({ path }) => path === '/api/parents')).toEqual([]);
    expect(screen.queryByText(/adresse e-mail/)).not.toBeInTheDocument();
  });
});

describe('The list of announcements', () => {
  it('writes each one on a line: what it is, for whom in plain words, and no colour of its own', async () => {
    schoolWith([announcement({ kind: 'CIRCULAIRE', attachmentUrl: PDF }), PLANNED]);
    renderScreen(<AnnouncementsPage />);

    const circular = await card('Kermesse');
    const readers = circular.getByText('Parents').parentElement!;
    const kind = circular.getByText('Circulaire').parentElement!;

    // A category is an icon and a word on a sunken ground; only a status has a colour.
    for (const category of [readers, kind]) {
      expect(category).toHaveClass('bg-sunken', 'text-muted-foreground');
      expect(category.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }
    expect(readers).toHaveTextContent('Destinataires : Parents');
    expect((await card('Fermeture exceptionnelle')).getByText('Programmée')).toHaveAttribute(
      'data-status',
      'info',
    );
  });

  it('offers those who publish to write the first one, with the only filled button', async () => {
    schoolWith([]);
    const user = userEvent.setup();
    renderScreen(<AnnouncementsPage />);

    const empty = await screen.findByRole('status', { name: 'Aucune annonce' });
    expect(empty.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('aucune-annonce'),
    );
    const write = within(empty).getByRole('button', { name: 'Écrire une annonce' });
    expect(write).toHaveClass('bg-primary');
    expect(screen.getByRole('button', { name: 'Nouvelle annonce' })).not.toHaveClass('bg-primary');

    await user.click(write);

    expect(screen.getByRole('dialog', { name: 'Nouvelle annonce' })).toBeVisible();
  });

  it('gives a reader of an empty list nothing to press', async () => {
    signIn('PARENT');
    schoolWith([]);
    renderScreen(<AnnouncementsPage />);

    expect(await screen.findByRole('status', { name: 'Aucune annonce' })).toHaveTextContent(
      "Les annonces de l'établissement apparaîtront ici.",
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
