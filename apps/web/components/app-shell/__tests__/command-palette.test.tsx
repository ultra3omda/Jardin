import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import type { UserRole } from '@/lib/auth/types';
import type { Command } from '@/lib/nav/commands';

import { CommandPalette } from '../command-palette';

const run = vi.fn();
const COMMANDS: Command[] = [
  { id: 'goto:students', kind: 'goto', label: 'Élèves', href: '/students', group: 'Scolarité' },
  { id: 'goto:classes', kind: 'goto', label: 'Classes', href: '/classes', group: 'Scolarité' },
  { id: 'action:new', kind: 'action', label: 'Nouvel élève', group: 'Actions', run },
];

function Page({ onNavigate }: { onNavigate: (href: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Rechercher
      </button>
      <CommandPalette
        open={open}
        commands={COMMANDS}
        onClose={() => setOpen(false)}
        onNavigate={onNavigate}
      />
    </>
  );
}

const box = () => screen.getByRole('combobox', { name: 'Rechercher une page ou un élève' });
const highlighted = () =>
  document.getElementById(box().getAttribute('aria-activedescendant') ?? '');
const labels = () => screen.queryAllByRole('option').map((option) => option.textContent);

const lina = { id: 's1', firstName: 'Lina', lastName: 'Ben Ali' };

async function openPalette(
  role: UserRole = 'SCHOOL_ADMIN',
  students = () => ({ items: [lina] }) as unknown,
) {
  signIn(role);
  const requested = fakeSchoolApi({ '/api/students': students });
  const onNavigate = vi.fn();
  const user = userEvent.setup();
  render(<Page onNavigate={onNavigate} />, { wrapper: browserTab() });
  await user.click(screen.getByRole('button', { name: 'Rechercher' }));
  return { user, onNavigate, requested };
}

afterEach(() => {
  closeSchool();
  run.mockReset();
});

describe('CommandPalette', () => {
  it('is not in the page while it is closed', () => {
    signIn('SCHOOL_ADMIN');
    render(<Page onNavigate={() => {}} />, { wrapper: browserTab() });
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
  });

  it('opens on the search box, with every page of the menu', async () => {
    await openPalette();
    expect(box()).toHaveFocus();
    expect(labels()).toEqual(['Élèves Scolarité', 'Classes Scolarité', 'Nouvel élève Actions']);
  });

  it('gives the focus back when Escape closes it', async () => {
    const { user } = await openPalette();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Rechercher' })).toHaveFocus();
  });

  it('tells assistive technologies which result Enter would open', async () => {
    const { user, onNavigate } = await openPalette();
    expect(highlighted()).toHaveTextContent('Élèves');

    await user.keyboard('{ArrowDown}');
    expect(highlighted()).toHaveTextContent('Classes');
    expect(highlighted()).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(highlighted()).toHaveTextContent('Nouvel élève');

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onNavigate).toHaveBeenCalledWith('/classes');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('narrows the list as the person types, whatever the accents, and counts what is left', async () => {
    const { user } = await openPalette();
    await user.type(box(), 'c');
    expect(labels()).toEqual(['Classes Scolarité']);
    expect(screen.getByRole('status')).toHaveTextContent('1 résultat');

    await user.clear(box());
    await user.type(box(), 'eleve');
    expect(labels()).toContain('Élèves Scolarité');
  });

  it('runs an action, and opens a page with the mouse', async () => {
    const { user, onNavigate } = await openPalette();
    await user.click(screen.getByRole('option', { name: /Nouvel élève/ }));
    expect(run).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Rechercher' }));
    await user.click(screen.getByRole('option', { name: /Élèves/ }));
    expect(onNavigate).toHaveBeenCalledWith('/students');
  });

  it('finds a pupil and opens their file', async () => {
    const { user, onNavigate } = await openPalette('TEACHER');
    await user.type(box(), 'lina');
    await user.click(await screen.findByRole('option', { name: /Lina Ben Ali/ }));
    expect(onNavigate).toHaveBeenCalledWith('/students/s1');
  });

  it('opens the page of their child to a parent, who has no access to the pupil files', async () => {
    const { user, onNavigate } = await openPalette('PARENT');
    await user.type(box(), 'lina');
    await user.click(await screen.findByRole('option', { name: /Lina Ben Ali/ }));
    expect(onNavigate).toHaveBeenCalledWith('/children/s1');
  });

  it('does not look for pupils on behalf of the platform team, which has none', async () => {
    const { user, requested } = await openPalette('COMMERCIAL');
    await user.type(box(), 'lina');
    expect(await screen.findByText('Aucun résultat pour « lina ».')).toBeInTheDocument();
    expect(requested).toEqual([]);
  });

  it('says that the pupils could not be searched, and tries again', async () => {
    let isDown = true;
    const { user } = await openPalette('SCHOOL_ADMIN', () =>
      isDown ? refuse(503) : { items: [lina] },
    );
    await user.type(box(), 'lina');

    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(screen.getByRole('status')).toHaveTextContent(
      "Les élèves n'ont pas pu être recherchés.",
    );
    expect(screen.queryByText(/Aucun résultat/)).toBeNull();

    isDown = false;
    await user.click(retry);
    expect(await screen.findByRole('option', { name: /Lina Ben Ali/ })).toBeInTheDocument();
    expect(box()).toHaveFocus();
  });

  it('starts afresh each time it opens', async () => {
    const { user } = await openPalette();
    await user.type(box(), 'lina');
    await user.click(await screen.findByRole('option', { name: /Lina Ben Ali/ }));

    await user.click(screen.getByRole('button', { name: 'Rechercher' }));

    expect(box()).toHaveValue('');
    await waitFor(() => expect(labels()).toHaveLength(COMMANDS.length));
  });
});
