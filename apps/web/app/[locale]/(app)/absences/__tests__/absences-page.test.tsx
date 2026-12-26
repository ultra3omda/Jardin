import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import AbsencesPage from '../page';

const THIS_YEAR = '2026-2027';

function schoolClass(id: string, name: string, schoolYear = THIS_YEAR) {
  return { id, name, level: 'CP', schoolYear, createdAt: '', updatedAt: '' };
}

const CP_A = schoolClass('c1', 'CP-A');
const CP_B = schoolClass('c2', 'CP-B');

interface Line {
  studentId: string;
  firstName: string;
  lastName: string;
  status: string | null;
  notes: string | null;
  recordedIn: { classId: string; name: string; schoolYear: string } | null;
}

function line(studentId: string, firstName: string, lastName: string, rest: Partial<Line> = {}) {
  return { studentId, firstName, lastName, status: null, notes: null, recordedIn: null, ...rest };
}

const AMINE = line('s1', 'Amine', 'Ayari');
const BAYA = line('s2', 'Baya', 'Bouzid');

interface School {
  classes?: unknown[];
  mine?: unknown[];
  lines?: Line[];
  sheet?: (url: URL) => unknown;
  bulk?: (body: { entries: { studentId: string; status: string }[] }) => unknown;
}

/** A school whose sheet remembers what is saved, like the real one. */
function openSchool({ classes = [CP_A, CP_B], mine = [], lines = [AMINE, BAYA], ...rest }: School) {
  let stored = lines;
  let lastSaved: { at: string; by: string } | null = null;
  return fakeSchoolApi({
    '/api/classes': ({ searchParams }) => {
      const items = searchParams.get('mine') === 'true' ? mine : classes;
      return { items, total: items.length };
    },
    '/api/attendance/sheet': (url) =>
      rest.sheet?.(url) ?? {
        classId: url.searchParams.get('classId'),
        className: 'CP-A',
        date: url.searchParams.get('date'),
        lastSaved,
        lines: stored,
      },
    '/api/attendance/bulk': (_url, init) => {
      const body = JSON.parse(String(init?.body));
      const answer = rest.bulk?.(body);
      if (answer) return answer;
      const asked = new Map(
        body.entries.map((e: { studentId: string; status: string }) => [e.studentId, e.status]),
      );
      stored = stored.map((l) => ({
        ...l,
        status: (asked.get(l.studentId) as string) ?? l.status,
      }));
      lastSaved = { at: '2026-10-15T07:12:00.000Z', by: 'Test TEACHER' };
      return stored.filter((l) => asked.has(l.studentId));
    },
  });
}

const choice = (pupil: string, status: string) =>
  screen.getByRole('radio', { name: `${pupil} : ${status}` });
const saveButton = () => screen.getByRole('button', { name: "Enregistrer l'appel" });

function savedSheets() {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => url === '/api/attendance/bulk')
    .map(([, init]) => JSON.parse(String(init?.body)));
}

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

describe('Roll call', () => {
  it('says the roll call is not saved when saving fails, and loses nothing', async () => {
    let isDown = true;
    openSchool({ bulk: () => (isDown ? refuse(500) : undefined) });
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);

    await screen.findByText('Amine Ayari');
    await user.click(choice('Amine Ayari', 'Absent'));
    await user.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent("L'appel n'est pas enregistré");
    expect(screen.queryByText(/Dernier enregistrement/)).not.toBeInTheDocument();
    expect(choice('Amine Ayari', 'Absent')).toBeChecked();

    isDown = false;
    await user.click(saveButton());
    expect(await screen.findByText(/Dernier enregistrement/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(choice('Amine Ayari', 'Absent')).toBeChecked();
  });

  it('cannot be filled in when the sheet cannot be loaded, and offers to try again', async () => {
    let isDown = true;
    openSchool({ sheet: () => (isDown ? refuse(503) : undefined) });
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Enregistrer l'appel" })).not.toBeInTheDocument();

    isDown = false;
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Amine Ayari')).toBeInTheDocument();
  });

  it('does not show the late answer of the class just left', async () => {
    let answerForA = (_sheet: unknown) => undefined as void;
    const sheetOf = (classId: string, lines: Line[]) => ({
      ...{ classId, className: '', date: '2026-10-15', lastSaved: null },
      lines,
    });
    openSchool({
      sheet: ({ searchParams }) =>
        searchParams.get('classId') === 'c1'
          ? new Promise((resolve) => (answerForA = resolve))
          : sheetOf('c2', [BAYA]),
    });
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);

    await user.selectOptions(await screen.findByLabelText('Classe'), 'c2');
    await screen.findByText('Baya Bouzid');
    await act(async () => answerForA(sheetOf('c1', [AMINE])));

    expect(screen.getByText('Baya Bouzid')).toBeInTheDocument();
    expect(screen.queryByText('Amine Ayari')).not.toBeInTheDocument();
  });

  it("opens on today's sheet of this year's class, today being the day at school", async () => {
    const requested = openSchool({ classes: [schoolClass('next', 'CP-A', '2027-2028'), CP_A] });
    renderScreen(<AbsencesPage />);

    await screen.findByText('Amine Ayari');
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-15');
    expect(requested).toContain('/api/attendance/sheet?classId=c1&date=2026-10-15');
    expect(requested.join()).not.toContain('classId=next');
  });

  it('opens on a class of the teacher, not on the first of the school', async () => {
    const requested = openSchool({ mine: [CP_B] });
    renderScreen(<AbsencesPage />);

    await screen.findByText('Amine Ayari');
    expect(screen.getByLabelText('Classe')).toHaveValue('c2');
    expect(requested.join()).not.toContain('classId=c1');
  });

  it('sends the lines that were changed and those nobody has recorded, never the others', async () => {
    openSchool({
      lines: [
        { ...AMINE, status: 'ABSENT', notes: 'certificat médical' },
        { ...BAYA, status: 'PRESENT' },
        line('s3', 'Chedi', 'Cherif'),
      ],
    });
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);

    await screen.findByText('Amine Ayari');
    expect(screen.getByText('certificat médical')).toBeInTheDocument();
    await user.click(choice('Baya Bouzid', 'Retard'));
    await user.click(saveButton());

    await waitFor(() =>
      expect(savedSheets()).toEqual([
        {
          classId: 'c1',
          date: '2026-10-15',
          entries: [
            { studentId: 's2', status: 'LATE' },
            { studentId: 's3', status: 'PRESENT' },
          ],
        },
      ]),
    );
  });

  it('does not undo what someone else has recorded since the sheet was opened', async () => {
    let lines = [AMINE, BAYA];
    openSchool({
      sheet: (url) => ({
        classId: 'c1',
        className: 'CP-A',
        date: url.searchParams.get('date'),
        lastSaved: null,
        lines,
      }),
    });
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');

    lines = [{ ...AMINE, status: 'EXCUSED' }, BAYA];
    await user.click(choice('Baya Bouzid', 'Absent'));
    await user.click(saveButton());

    await waitFor(() =>
      expect(savedSheets()[0]?.entries).toEqual([{ studentId: 's2', status: 'ABSENT' }]),
    );
    expect(choice('Amine Ayari', 'Excusé')).toBeChecked();
  });

  it('shows a pupil already recorded in another class, without letting it be changed', async () => {
    openSchool({
      lines: [
        {
          ...AMINE,
          status: 'ABSENT',
          recordedIn: { classId: 'c2', name: 'CP-B', schoolYear: THIS_YEAR },
        },
        BAYA,
      ],
    });
    renderScreen(<AbsencesPage />);

    const row = (await screen.findByText('Amine Ayari')).closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Absent');
    expect(row).toHaveTextContent('Pointé en CP-B');
    expect(within(row).queryByRole('radio')).not.toBeInTheDocument();
  });

  it('asks before dropping unsaved marks, when the class or the date changes', async () => {
    openSchool({});
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');
    await user.click(choice('Amine Ayari', 'Absent'));

    await user.selectOptions(screen.getByLabelText('Classe'), 'CP-B');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rester' }));
    expect(screen.getByLabelText('Classe')).toHaveValue('c1');
    expect(choice('Amine Ayari', 'Absent')).toBeChecked();

    await user.selectOptions(screen.getByLabelText('Classe'), 'CP-B');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Changer sans enregistrer' }),
    );
    expect(screen.getByLabelText('Classe')).toHaveValue('c2');
    await waitFor(() => expect(choice('Amine Ayari', 'Présent')).toBeChecked());
  });

  it('has no day to come: nobody can be there before the day itself', async () => {
    const requested = openSchool({});
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');
    const date = screen.getByLabelText('Date');
    expect(date).toHaveAttribute('max', '2026-10-15');

    fireEvent.change(date, { target: { value: '2026-10-16' } });

    expect(date).toHaveAccessibleDescription(/Ce jour n'est pas encore arrivé/);
    expect(date).toBeInvalid();
    fireEvent.blur(date);
    expect(date).toHaveValue('2026-10-15');
    expect(date).toBeValid();
    expect(requested.join()).not.toContain('date=2026-10-16');
  });

  it('keeps the marks while a date is being typed', async () => {
    openSchool({});
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');
    await user.click(choice('Amine Ayari', 'Absent'));

    await user.clear(screen.getByLabelText('Date'));

    expect(choice('Amine Ayari', 'Absent')).toBeChecked();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the class and the marks when the session is renewed', async () => {
    openSchool({});
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');
    await user.selectOptions(screen.getByLabelText('Classe'), 'CP-B');
    await screen.findByText('Amine Ayari');
    await user.click(choice('Amine Ayari', 'Absent'));

    act(() => useAuthStore.setState({ accessToken: 'renewed' }));

    expect(screen.getByLabelText('Classe')).toHaveValue('c2');
    expect(choice('Amine Ayari', 'Absent')).toBeChecked();
  });

  it('can be read but not saved by a member of the staff', async () => {
    signIn('STAFF');
    openSchool({ lines: [{ ...AMINE, status: 'LATE' }, BAYA] });
    renderScreen(<AbsencesPage />);

    const row = (await screen.findByText('Amine Ayari')).closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Retard');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: "Enregistrer l'appel" })).not.toBeInTheDocument();
  });

  it('says the classes could not be loaded, instead of an empty school', async () => {
    fakeSchoolApi({ '/api/classes': () => refuse(503) });
    renderScreen(<AbsencesPage />);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});

describe('The look of a roll call', () => {
  it('goes from pupil to pupil with the arrows, and marks with a letter or a figure', async () => {
    openSchool({});
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');

    choice('Amine Ayari', 'Présent').focus();
    await user.keyboard('a');
    expect(choice('Amine Ayari', 'Absent')).toBeChecked();
    // The focus follows the mark: a screen reader says what was chosen.
    expect(choice('Amine Ayari', 'Absent')).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(choice('Baya Bouzid', 'Présent')).toHaveFocus();
    expect(choice('Amine Ayari', 'Absent')).toBeChecked();
    // The figures follow the segments: there, late, away, excused.
    await user.keyboard('2');
    expect(choice('Baya Bouzid', 'Retard')).toBeChecked();
    await user.keyboard('3');
    expect(choice('Baya Bouzid', 'Absent')).toBeChecked();
    await user.keyboard('4');
    expect(choice('Baya Bouzid', 'Excusé')).toBeChecked();

    await user.keyboard('{ArrowUp}');
    expect(choice('Amine Ayari', 'Absent')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(choice('Amine Ayari', 'Absent')).toHaveFocus();
  });

  it('says each state with its word and its shape, in the list and in the count', async () => {
    signIn('STAFF');
    openSchool({
      lines: [
        { ...AMINE, status: 'LATE' },
        { ...BAYA, status: 'ABSENT' },
      ],
    });
    renderScreen(<AbsencesPage />);

    const stored = within((await screen.findByText('Amine Ayari')).closest('li') as HTMLElement);
    expect(stored.getByText('Retard')).toHaveAttribute('data-status', 'caution');
    expect(stored.getByText('Retard').querySelector('svg')).toBeInTheDocument();

    const count = within(screen.getByRole('list', { name: "Compte de l'appel" }));
    expect(count.getAllByRole('listitem').map((chip) => chip.textContent)).toEqual([
      'Présent : 0',
      'Retard : 1',
      'Absent : 1',
      'Excusé : 0',
    ]);
    expect(count.getByText('Absent : 1')).toHaveAttribute('data-status', 'negative');
  });

  it('shows the word of the chosen state only, and the shape of the others', async () => {
    openSchool({});
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    const line = within((await screen.findByText('Amine Ayari')).closest('li') as HTMLElement);

    expect(line.getByText('Présent')).toBeInTheDocument();
    expect(line.queryByText('Absent')).not.toBeInTheDocument();
    await user.click(choice('Amine Ayari', 'Absent'));

    expect(line.getByText('Absent')).toBeInTheDocument();
    expect(line.queryByText('Présent')).not.toBeInTheDocument();
    expect(line.getAllByRole('radio')).toHaveLength(4);
  });

  it('offers the states in the order of the sheet: there, late, away, excused', async () => {
    openSchool({});
    renderScreen(<AbsencesPage />);
    const line = within((await screen.findByText('Amine Ayari')).closest('li') as HTMLElement);

    expect(line.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
      'PRESENT',
      'LATE',
      'ABSENT',
      'EXCUSED',
    ]);
    expect(screen.getByText(/P, R, A, E ou 1 à 4/)).toBeInTheDocument();
  });

  it('takes no mark from the keyboard while the roll call is being saved', async () => {
    // A save that never answers: the sheet stays switched off.
    openSchool({ bulk: () => new Promise(() => undefined) });
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');
    await user.click(choice('Amine Ayari', 'Retard'));
    await user.click(saveButton());
    await waitFor(() => expect(choice('Baya Bouzid', 'Présent')).toBeDisabled());

    // A browser may still hand a key to the radio that had the focus.
    fireEvent.keyDown(choice('Baya Bouzid', 'Présent'), { key: 'a' });
    fireEvent.keyDown(choice('Amine Ayari', 'Retard'), { key: '4' });

    expect(choice('Baya Bouzid', 'Présent')).toBeChecked();
    expect(choice('Amine Ayari', 'Retard')).toBeChecked();
  });

  it('says in the bar who saved it, where it is read out, and then offers to update it', async () => {
    openSchool({});
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);
    await screen.findByText('Amine Ayari');
    expect(screen.queryByRole('button', { name: "Mettre à jour l'appel" })).not.toBeInTheDocument();

    await user.click(saveButton());

    // In the bar that follows the screen, in the paragraph a screen reader announces.
    const said = await screen.findByText(/Dernier enregistrement.*par Test TEACHER/);
    expect(said).toHaveAttribute('role', 'status');
    expect(said.parentElement?.parentElement).toHaveClass('sticky', 'bottom-0');
    expect(screen.getByRole('button', { name: "Mettre à jour l'appel" })).toBeInTheDocument();

    // A new mark takes its place: what is not saved is what matters then.
    await user.click(choice('Amine Ayari', 'Absent'));
    expect(screen.getByRole('status')).toHaveTextContent('1 modification');
    expect(screen.queryByText(/Dernier enregistrement/)).not.toBeInTheDocument();
  });
});

describe("Attendance of a parent's children", () => {
  const day = (date: string, status: string) => ({
    studentId: 's1',
    studentName: 'Lina Ben Ali',
    date,
    status,
    notes: null,
  });

  beforeEach(() => signIn('PARENT'));

  it('shows the latest days, then the older ones on demand', async () => {
    fakeSchoolApi({
      '/api/attendance/my-children': ({ searchParams }) => ({
        items:
          searchParams.get('page') === '2'
            ? [day('2026-09-15', 'LATE')]
            : [day('2026-10-14', 'ABSENT')],
        total: 61,
      }),
    });
    const user = userEvent.setup();
    renderScreen(<AbsencesPage />);

    expect(await screen.findByText('14/10/2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Suivant/ }));

    expect(await screen.findByText('15/09/2026')).toBeInTheDocument();
    expect(screen.getByText('Page 2 sur 2')).toBeInTheDocument();
  });

  it('does not take a failure for an empty history', async () => {
    fakeSchoolApi({ '/api/attendance/my-children': () => refuse(500) });
    renderScreen(<AbsencesPage />);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Aucun relevé de présence')).not.toBeInTheDocument();
  });
});
