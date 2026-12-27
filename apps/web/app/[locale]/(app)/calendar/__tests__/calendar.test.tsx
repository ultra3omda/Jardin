import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import type { CalendarEvent } from '@/lib/api/calendar';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import {
  fakeSchoolRoutes,
  inSchoolOf,
  refuseWith,
  type SentRequest,
} from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { inMenu } from '@/lib/test-utils/row-menu';
import CalendarPage from '../page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

/** The end of a school year, when the next one is being prepared. */
const NOW = new Date('2027-06-10T08:00:00.000Z');

function event(data: Partial<CalendarEvent> = {}): CalendarEvent {
  const day = '2027-06-19T00:00:00.000Z';
  return {
    id: 'fair',
    title: 'Kermesse',
    type: 'EVENT',
    startDate: day,
    endDate: day,
    schoolYear: '2026-2027',
    notes: null,
    ...data,
  };
}

const PHOTO = event({
  id: 'photo',
  title: 'Photo de classe',
  startDate: '2026-10-05T00:00:00.000Z',
  endDate: '2026-10-05T00:00:00.000Z',
});
const BACK_TO_SCHOOL = event({
  id: 'back',
  title: 'Rentrée des classes',
  startDate: '2027-09-15T00:00:00.000Z',
  endDate: '2027-09-15T00:00:00.000Z',
  schoolYear: '2027-2028',
});

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

const calendarOf = (events: CalendarEvent[], routes: Routes = {}): SentRequest[] =>
  fakeSchoolRoutes({
    'GET /api/calendar': ({ query }) =>
      events.filter(({ schoolYear }) => schoolYear === query.get('schoolYear')),
    ...routes,
  });

const openPage = () =>
  renderScreen(
    <>
      <CalendarPage />
      <Toaster />
    </>,
  );

const yearShown = () => screen.getByRole('combobox', { name: 'Année scolaire' });

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /Nouvel événement/ }));
  return within(screen.getByRole('dialog', { name: 'Nouvel événement' }));
}

async function fillIn(
  user: ReturnType<typeof userEvent.setup>,
  form: ReturnType<typeof within>,
  { title, start, end }: { title: string; start: string; end: string },
) {
  await user.type(form.getByLabelText(/Titre/), title);
  await user.type(form.getByLabelText(/Début/), start);
  await user.type(form.getByLabelText(/Fin/), end);
  await user.click(form.getByRole('button', { name: 'Ajouter' }));
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  signIn('SCHOOL_ADMIN');
  inSchoolOf('PRIMARY_SCHOOL');
});

afterEach(() => {
  closeSchool();
  vi.useRealTimers();
});

describe('The calendar of the school', () => {
  it('opens on the year in progress, what comes next first and what is over folded', async () => {
    const user = userEvent.setup();
    calendarOf([PHOTO, event({ notes: 'Dans la cour, avec les familles.' }), BACK_TO_SCHOOL]);
    openPage();

    expect(await screen.findByText('Kermesse')).toBeVisible();
    expect(screen.getByText('samedi 19 juin 2027')).toBeVisible();
    expect(screen.getByText('Dans la cour, avec les familles.')).toBeVisible();
    expect(yearShown()).toHaveValue('2026-2027');
    expect(screen.queryByText('Rentrée des classes')).not.toBeInTheDocument();

    expect(screen.getByText('Photo de classe')).not.toBeVisible();
    await user.click(screen.getByText('1 événement passé'));
    expect(screen.getByText('Photo de classe')).toBeVisible();
  });

  it('lists the year month by month, each event with its type in words', async () => {
    const holidays = event({
      id: 'eid',
      title: 'Aïd el-Fitr',
      type: 'HOLIDAY',
      startDate: '2027-06-30T00:00:00.000Z',
      endDate: '2027-07-01T00:00:00.000Z',
    });
    const exams = event({
      id: 'exams',
      title: 'Examens du troisième trimestre',
      type: 'EXAM',
      startDate: '2027-07-05T00:00:00.000Z',
      endDate: '2027-07-05T00:00:00.000Z',
    });
    calendarOf([event(), holidays, exams]);
    openPage();

    const june = within(await screen.findByRole('region', { name: 'juin 2027' }));
    expect(june.getAllByRole('listitem').map((line) => line.textContent)).toEqual([
      'samedi 19 juin 2027KermesseÉvénement',
      'du mercredi 30 juin 2027 au jeudi 1 juillet 2027Aïd el-FitrJour férié',
    ]);
    const july = within(screen.getByRole('region', { name: 'juillet 2027' }));
    expect(july.getByText('Examens du troisième trimestre')).toBeVisible();
    expect(july.getByText('Examen')).toBeVisible();
  });

  it('sets the days without school back, and gives no colour to a type', async () => {
    calendarOf([event(), event({ id: 'winter', title: "Vacances d'hiver", type: 'VACATION' })]);
    openPage();

    const lineOf = async (title: string) => (await screen.findByText(title)).closest('li')!;
    expect(await lineOf("Vacances d'hiver")).toHaveClass('bg-sunken');
    expect(await lineOf('Kermesse')).not.toHaveClass('bg-sunken');
    for (const type of ['Vacances', 'Événement']) {
      expect(screen.getByText(type)).toHaveClass('text-muted-foreground');
    }
  });

  it('offers in an empty year the button that fills it, and only one filled button', async () => {
    const user = userEvent.setup();
    calendarOf([]);
    openPage();

    const add = await screen.findByRole('button', { name: 'Ajouter un événement' });
    expect(screen.getByRole('button', { name: 'Nouvel événement' })).toHaveClass('border-control');
    await user.click(add);

    expect(screen.getByRole('dialog', { name: 'Nouvel événement' })).toBeInTheDocument();
  });

  it('lets an event in Arabic run from right to left', async () => {
    const inArabic = { title: 'عطلة الربيع (CE1)', notes: 'العودة يوم 5 أفريل.' };
    calendarOf([event(inArabic)]);
    openPage();

    for (const text of Object.values(inArabic)) {
      expect(await screen.findByText(text)).toHaveAttribute('dir', 'auto');
    }
    const form = await openForm(userEvent.setup());
    expect(form.getByLabelText(/Titre/)).toHaveAttribute('dir', 'auto');
    expect(form.getByLabelText(/Précisions/)).toHaveAttribute('dir', 'auto');
  });

  it('shows another year when it is chosen, and says when there is nothing in it', async () => {
    const user = userEvent.setup();
    calendarOf([PHOTO, BACK_TO_SCHOOL]);
    openPage();
    await screen.findByText('Photo de classe');

    await user.selectOptions(yearShown(), '2027-2028');
    expect(await screen.findByText('Rentrée des classes')).toBeVisible();

    await user.selectOptions(yearShown(), '2025-2026');
    expect(await screen.findByText('Aucun événement en 2025-2026')).toBeInTheDocument();
  });

  it('adds an event without asking for its year, then shows the year it falls in', async () => {
    const user = userEvent.setup();
    const events = [event()];
    const sent = calendarOf(events, {
      'POST /api/calendar': () => {
        events.push(BACK_TO_SCHOOL);
        return BACK_TO_SCHOOL;
      },
    });
    openPage();

    const form = await openForm(user);
    expect(form.queryByLabelText(/Année/)).not.toBeInTheDocument();
    await user.selectOptions(form.getByLabelText(/Type/), 'Réunion');
    await fillIn(user, form, {
      title: 'Rentrée des classes',
      start: '2027-09-15',
      end: '2027-09-15',
    });

    expect(await screen.findByText('Rentrée des classes')).toBeVisible();
    expect(yearShown()).toHaveValue('2027-2028');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent.filter(({ method }) => method === 'POST').map(({ body }) => body)).toEqual([
      {
        title: 'Rentrée des classes',
        type: 'MEETING',
        startDate: '2027-09-15',
        endDate: '2027-09-15',
      },
    ]);
  });

  it('says next to the field that the end comes before the start, and sends nothing', async () => {
    const user = userEvent.setup();
    const sent = calendarOf([]);
    openPage();

    const form = await openForm(user);
    await fillIn(user, form, { title: 'Kermesse', start: '2027-06-19', end: '2027-06-18' });

    expect(await form.findByText('La fin doit être après le début.')).toBeInTheDocument();
    expect(form.getByLabelText(/Fin/)).toHaveAttribute('aria-invalid', 'true');
    expect(sent.filter(({ method }) => method === 'POST')).toEqual([]);
  });

  it('says inside the window why nothing was added, and keeps what was typed', async () => {
    const user = userEvent.setup();
    calendarOf([], { 'POST /api/calendar': () => refuseWith(503, 'UNAVAILABLE') });
    openPage();

    const form = await openForm(user);
    await fillIn(user, form, { title: 'Kermesse', start: '2027-06-19', end: '2027-06-19' });

    expect(await form.findByText(/momentanément indisponible/)).toBeInTheDocument();
    expect(form.getByLabelText(/Titre/)).toHaveValue('Kermesse');
  });

  it('asks before an event is deleted, then takes it off the list', async () => {
    const user = userEvent.setup();
    const events = [event()];
    const sent = calendarOf(events, {
      'DELETE /api/calendar/fair': () => {
        events.pop();
        return null;
      },
    });
    openPage();

    await user.click(await inMenu(user, 'Supprimer', 'Kermesse'));
    const question = within(screen.getByRole('dialog', { name: 'Supprimer « Kermesse » ?' }));
    expect(sent.filter(({ method }) => method === 'DELETE')).toEqual([]);
    await user.click(question.getByRole('button', { name: "Supprimer l'événement" }));

    expect(await screen.findByText('Événement supprimé.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Kermesse')).not.toBeInTheDocument());
  });

  it('leaves the calendar as it is to those who only read it', async () => {
    signIn('PARENT');
    calendarOf([event()]);
    openPage();

    expect(await screen.findByText('Kermesse')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers to try again when it could not be read', async () => {
    calendarOf([], { 'GET /api/calendar': () => refuseWith(503, 'UNAVAILABLE') });
    openPage();

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
    expect(screen.queryByText(/Aucun événement/)).not.toBeInTheDocument();
  });
});
