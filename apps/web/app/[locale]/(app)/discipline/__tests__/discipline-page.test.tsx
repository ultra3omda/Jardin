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
import type { DisciplineIncident } from '@/lib/api/discipline';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToastStore } from '@/lib/ui/use-toast';
import { named } from '@/lib/test-utils/row-menu';
import DisciplinePage from '../page';

function incident(id: string, rest: Partial<DisciplineIncident> = {}): DisciplineIncident {
  return {
    id,
    studentId: 's1',
    studentName: 'Lina Ben Ali',
    classId: null,
    type: 'MINOR',
    occurredAt: '2026-10-14T00:00:00.000Z',
    description: 'Bavardage pendant la dictée.',
    sanction: null,
    status: 'OPEN',
    resolutionNote: null,
    resolvedAt: null,
    reportedById: 'user-TEACHER',
    resolvedById: null,
    createdAt: '',
    updatedAt: '',
    ...rest,
  };
}

const CHAT = incident('i1');
const RESOLVED = incident('i2', { studentName: 'Omar Mejri', status: 'RESOLVED' });

interface School {
  items?: DisciplineIncident[];
  openCount?: number;
  resolvedCount?: number;
  /** An answer other than the usual one to what is written. */
  onWrite?: () => unknown;
  /** An answer other than the usual one for the second page. */
  onSecondPage?: () => unknown;
}

function openSchool({ items = [CHAT, RESOLVED], onWrite, onSecondPage, ...counts }: School = {}) {
  const { openCount = 1, resolvedCount = 1 } = counts;
  return fakeSchoolApi({
    '/api/discipline': ({ searchParams }, init) => {
      if (init?.method === 'POST') return onWrite?.() ?? CHAT;
      if (onSecondPage && searchParams.get('page') === '2') return onSecondPage();
      const status = searchParams.get('status');
      const total =
        status === 'OPEN' ? openCount : status ? resolvedCount : openCount + resolvedCount;
      const shown = items.filter((one) => !status || one.status === status);
      return { items: shown, total, openCount, resolvedCount };
    },
    '/api/discipline/i1': () => (onWrite ? onWrite() : null),
    '/api/discipline/i1/resolve': () => onWrite?.() ?? CHAT,
    '/api/students/directory': () => ({ items: [pupil('s1', 'Lina', 'Ben Ali', 'c1')], total: 1 }),
  });
}

function openPage() {
  renderScreen(
    <>
      <DisciplinePage />
      <Toaster />
    </>,
  );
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
const confirm = (name: string) => userEvent.click(inDialog().getByRole('button', { name }));

function type(label: string | RegExp, value: string) {
  fireEvent.change(inDialog().getByLabelText(label), { target: { value } });
}

beforeEach(() => {
  // Half past midnight on Thursday 15 October in Tunis; still Wednesday in London.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-14T23:30:00.000Z') });
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  signIn('SCHOOL_ADMIN');
});

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
  vi.useRealTimers();
});

describe('The incidents of the school', () => {
  it('come by pages, and are all counted whatever the page', async () => {
    const requested = openSchool({ openCount: 31, resolvedCount: 40 });
    openPage();

    expect(await screen.findByText('31 incidents en cours, 40 résolus.')).toBeTruthy();
    expect(screen.getByText('71 incidents')).toBeTruthy();
    await press('Suivant');

    await waitFor(() => expect(requested.at(-1)).toMatch(/[?&]page=2(&|$)/));
  });

  it('keep their totals in view while another page loads', async () => {
    const neverAnswers = () => new Promise(() => undefined);
    openSchool({ openCount: 31, resolvedCount: 40, onSecondPage: neverAnswers });
    openPage();
    await screen.findByText('71 incidents');

    await press('Suivant');

    await waitFor(() => expect(screen.queryByText('Lina Ben Ali')).toBeNull());
    expect(screen.getByText('31 incidents en cours, 40 résolus.')).toBeTruthy();
  });

  it('are found by status, from the first page', async () => {
    const requested = openSchool({ openCount: 31, resolvedCount: 40 });
    openPage();
    await screen.findByText('71 incidents');
    await press('Suivant');

    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'OPEN');

    expect(await screen.findByText('31 incidents')).toBeTruthy();
    expect(requested.at(-1)).toMatch(/[?&]page=1(&|$)/);
    expect(screen.queryByText('Omar Mejri')).toBeNull();
    expect(screen.getByText('31 incidents en cours, 40 résolus.')).toBeTruthy();
  });

  it('keep the choice of a status that has none', async () => {
    openSchool({ items: [CHAT], openCount: 1, resolvedCount: 0 });
    openPage();
    await screen.findByText('Lina Ben Ali');

    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'RESOLVED');

    expect(await screen.findByText('Aucun incident résolu')).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText('Statut'), '');
    expect(await screen.findByText('Lina Ben Ali')).toBeTruthy();
  });

  it('can be asked for again when they could not be loaded', async () => {
    let isDown = true;
    fakeSchoolApi({
      '/api/discipline': () =>
        isDown ? refuse(403) : { items: [CHAT], total: 1, openCount: 1, resolvedCount: 0 },
    });
    openPage();
    await hearAlert('Impossible de charger les incidents.');

    isDown = false;
    await press('Réessayer');

    expect(await screen.findByText('Lina Ben Ali')).toBeTruthy();
  });

  it('are reported by a teacher, and changed by the direction only', async () => {
    signIn('TEACHER');
    openSchool();
    openPage();

    expect(await screen.findByText('Lina Ben Ali')).toBeTruthy();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Signaler un incident',
    ]);
  });

  it('are only read by the parents', async () => {
    signIn('PARENT');
    openSchool({ items: [CHAT], openCount: 1, resolvedCount: 0 });
    openPage();

    expect(await screen.findByText('Bavardage pendant la dictée.')).toBeTruthy();
    expect(screen.getByText('14/10/2026')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('are told to a parent as what was noted, then the facts, without a table of faults', async () => {
    signIn('PARENT');
    const fight = incident('i3', { type: 'SUSPENSION', sanction: 'Trois jours à la maison' });
    openSchool({ items: [fight], openCount: 1, resolvedCount: 0 });
    openPage();

    const note = within(await screen.findByRole('list', { name: 'Discipline' }));
    expect(
      note.getByRole('heading', { name: 'Un incident a été noté le mercredi 14 octobre 2026.' }),
    ).toBeVisible();
    expect(note.getByText('Bavardage pendant la dictée.')).toBeVisible();
    expect(note.getByText('Trois jours à la maison')).toBeVisible();
    // How serious it was is written in ink; only what is still open has a colour.
    expect(note.getByText('Suspension')).not.toHaveAttribute('data-status');
    expect(note.getByText('En cours')).toHaveAttribute('data-status', 'caution');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('show how serious each one is, and where it stands, with a shape and a word', async () => {
    const grave = incident('i3', { studentName: 'Sami Gharbi', type: 'SUSPENSION' });
    openSchool({ items: [CHAT, RESOLVED, grave], openCount: 2, resolvedCount: 1 });
    openPage();

    // How serious it is stands under the name on a phone, and in its column on a wide screen.
    const chips = (name: RegExp) =>
      within(screen.getByRole('row', { name }))
        .getAllByText(/Mineur|Suspension|En cours|Résolu/)
        .map((chip) => [chip.textContent, chip.getAttribute('data-status')])
        .slice(1);
    await screen.findByRole('row', { name: /Lina Ben Ali/ });
    expect(chips(/Lina Ben Ali/)).toEqual([
      ['Mineur', 'caution'],
      ['En cours', 'caution'],
    ]);
    expect(chips(/Omar Mejri/)).toEqual([
      ['Mineur', 'caution'],
      ['Résolu', 'positive'],
    ]);
    expect(chips(/Sami Gharbi/)[0]).toEqual(['Suspension', 'negative']);
    // The gravest is filled, to be seen before it is read; every chip has its shape.
    const [suspension] = within(screen.getByRole('row', { name: /Sami Gharbi/ })).getAllByText(
      'Suspension',
    ) as [HTMLElement];
    expect(suspension).toHaveClass('bg-negative-solid');
    expect(suspension.querySelector('svg')).not.toBeNull();
  });

  it('let a teacher read on a phone what happened, without a window to open', async () => {
    signIn('TEACHER');
    openSchool({ items: [CHAT], openCount: 1, resolvedCount: 0 });
    openPage();

    const name = within(await screen.findByRole('row', { name: /Lina Ben Ali/ })).getAllByRole(
      'cell',
    )[1];
    expect(name).toHaveTextContent(CHAT.description);
  });
});

describe('Reporting an incident', () => {
  async function fill() {
    await open('Signaler un incident');
    await userEvent.click(inDialog().getByRole('combobox', { name: 'Élève' }));
    await userEvent.type(screen.getByRole('combobox', { name: 'Rechercher un élève' }), 'ben ali');
    await userEvent.click(await screen.findByRole('option', { name: 'Lina Ben Ali Classe c1' }));
    type('Description', 'Une dispute dans la cour.\nLes deux se sont excusés.');
  }

  it('is about today at the school unless another day is chosen', async () => {
    openSchool();
    openPage();
    await fill();

    expect(inDialog().getByLabelText('Date')).toHaveProperty('value', '2026-10-15');
    await confirm('Signaler');

    expect(await screen.findByText('Incident signalé.')).toBeTruthy();
    expect(sent()).toEqual([
      {
        to: 'POST /api/discipline',
        body: {
          studentId: 's1',
          type: 'MINOR',
          occurredAt: '2026-10-15',
          description: 'Une dispute dans la cour.\nLes deux se sont excusés.',
        },
      },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps what was typed when it is not saved, with the reason', async () => {
    openSchool({ onWrite: () => refuse(503) });
    openPage();
    await fill();

    await confirm('Signaler');

    await hearAlert("L'incident n'est pas enregistré.");
    expect(inDialog().getByLabelText('Description')).toHaveProperty(
      'value',
      'Une dispute dans la cour.\nLes deux se sont excusés.',
    );
  });

  it('names what is missing', async () => {
    openSchool();
    openPage();
    await open('Signaler un incident');
    type('Description', '   ');
    type('Date', '');

    await confirm('Signaler');

    await inDialog().findAllByRole('alert');
    for (const label of ['Élève', 'Description', 'Date']) {
      expect(inDialog().getByLabelText(label)).toHaveAccessibleDescription(
        'Ce champ est obligatoire.',
      );
    }
    expect(sent()).toEqual([]);
  });
});

describe('An incident already reported', () => {
  it('is corrected without losing its day, and stays about the same pupil', async () => {
    openSchool();
    openPage();
    await open('Modifier : Lina Ben Ali, 14/10/2026');

    expect(inDialog().getByText('Lina Ben Ali')).toBeTruthy();
    expect(inDialog().queryByRole('combobox', { name: 'Élève' })).toBeNull();
    expect(inDialog().getByLabelText('Date')).toHaveProperty('value', '2026-10-14');
    type('Sanction', 'Avertissement oral');
    await confirm('Enregistrer');

    expect(await screen.findByText('Incident enregistré.')).toBeTruthy();
    expect(sent()).toEqual([
      { to: 'PATCH /api/discipline/i1', body: { sanction: 'Avertissement oral' } },
    ]);
  });

  it('is resolved once it is confirmed, since it cannot be opened again', async () => {
    openSchool();
    openPage();
    await open('Résoudre : Lina Ben Ali, 14/10/2026');
    expect(sent()).toEqual([]);

    await confirm('Résoudre');

    expect(await screen.findByText('Incident résolu.')).toBeTruthy();
    expect(sent().map(({ to }) => to)).toEqual(['POST /api/discipline/i1/resolve']);
  });

  it('disappears once it is confirmed, and stays when that failed', async () => {
    let isDown = true;
    openSchool({ onWrite: () => (isDown ? refuse(503) : null) });
    openPage();
    await open('Supprimer : Lina Ben Ali, 14/10/2026');
    expect(sent()).toEqual([]);

    await confirm('Supprimer');
    expect(await screen.findByText(/^L'incident n'est pas supprimé\./)).toBeTruthy();

    isDown = false;
    await confirm('Supprimer');
    expect(await screen.findByText('Incident supprimé.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
