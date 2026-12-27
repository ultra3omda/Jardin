import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { anAccount } from '@/components/accounts/__tests__/an-account';
import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, frenchTab } from '@/lib/api/__tests__/fake-school-routes';
import type { ParentAccount } from '@/lib/api/parents';
import { inMenu } from '@/lib/test-utils/row-menu';
import ParentsPage from '../page';

vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

/** One parent out of two is called Salma, and one out of two has no address. */
const parents = (count: number): ParentAccount[] =>
  Array.from({ length: count }, (_, i) =>
    anAccount(`p${i + 1}`, i % 2 ? 'Karim' : 'Salma', {
      role: 'PARENT',
      lastName: `Nom${i + 1}`,
      email: i % 2 ? `parent${i + 1}@famille.test` : `parent-${i + 1}@import.invalid`,
    }),
  );

async function openPage(count: number) {
  let items = parents(count);
  fakeSchoolRoutes({
    'GET /api/parents': () => ({ items, total: count }),
    'PATCH /api/parents/p101': ({ body }) => {
      items = items.map((p) => (p.id === 'p101' ? { ...p, ...(body as object) } : p));
      return items[100];
    },
  });
  const user = userEvent.setup();
  render(<ParentsPage />, { wrapper: frenchTab() });
  await screen.findByRole('list', { name: 'Parents' });
  return user;
}

const cards = () => within(screen.getByRole('list', { name: 'Parents' })).getAllByRole('listitem');
const nextOnes = () => screen.queryByRole('button', { name: 'Voir les parents suivants' });

beforeEach(() => {
  goTo('/fr/parents');
  signIn('SCHOOL_ADMIN');
});
afterEach(closeSchool);

describe('The parents of a large school', () => {
  it('are shown sixty at a time, and the page says out of how many', async () => {
    const user = await openPage(150);

    expect(cards()).toHaveLength(60);
    expect(screen.getByText('60 sur 150')).toBeVisible();

    await user.click(nextOnes()!);
    expect(cards()).toHaveLength(120);
    expect(screen.getByText('120 sur 150')).toBeVisible();

    await user.click(nextOnes()!);
    expect(cards()).toHaveLength(150);
    expect(nextOnes()).not.toBeInTheDocument();
    expect(screen.queryByText(/ sur 150/)).not.toBeInTheDocument();
  });

  it('go on being read at the first of the next ones, the button being further down or gone', async () => {
    const user = await openPage(90);

    nextOnes()!.focus();
    await user.keyboard('{Enter}');

    expect(cards()[60]).toHaveFocus();
    expect(cards()[60]).toHaveTextContent('Salma Nom61');
    await user.tab();
    expect(cards()[60]).toContainElement(document.activeElement as HTMLElement);
  });

  it('are all searched, those that are not on the screen too', async () => {
    const user = await openPage(150);

    await user.type(screen.getByRole('searchbox'), 'nom149');

    expect(cards().map((card) => card.textContent)).toEqual([
      expect.stringContaining('Salma Nom149'),
    ]);
    expect(nextOnes()).not.toBeInTheDocument();
  });

  it('start again at the first ones for another search', async () => {
    const user = await openPage(300);
    await user.click(nextOnes()!);
    expect(cards()).toHaveLength(120);

    await user.type(screen.getByRole('searchbox'), 'salma');
    expect(cards()).toHaveLength(60);
    expect(screen.getByText('60 sur 150')).toBeVisible();

    await user.click(nextOnes()!);
    await user.clear(screen.getByRole('searchbox'));
    expect(cards()).toHaveLength(60);
    expect(screen.getByText('60 sur 300')).toBeVisible();
  });

  it('stay as many on the screen once one of them has been corrected', async () => {
    const user = await openPage(150);
    await user.click(nextOnes()!);
    await user.click(await inMenu(user, 'Modifier', '', within(cards()[100]!)));
    const dialog = within(screen.getByRole('dialog'));

    await user.clear(dialog.getByLabelText(/^Prénom/));
    await user.type(dialog.getByLabelText(/^Prénom/), 'Nour');
    await user.click(dialog.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Nour Nom101')).toBeVisible();
    expect(cards()).toHaveLength(120);
  });

  it('start again at the first ones when only those without an address are kept', async () => {
    const user = await openPage(300);
    await user.click(nextOnes()!);

    await user.click(screen.getByRole('checkbox', { name: 'Sans adresse e-mail (150)' }));

    expect(cards()).toHaveLength(60);
    expect(screen.getByText('60 sur 150')).toBeVisible();
  });
});

describe('The search of the parents', () => {
  it('shows a key at once, before the cards follow', async () => {
    await openPage(150);
    const field = screen.getByRole<HTMLInputElement>('searchbox');

    // Without the tools of the test, which would wait for everything that a key sets off.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setValue.call(field, 'nom149');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await Promise.resolve();

    expect(field).toHaveValue('nom149');
    expect(cards()).toHaveLength(60);
    await waitFor(() => expect(cards()).toHaveLength(1));
  });
});

describe('The parents of a small school', () => {
  it('are all there, with nothing more to ask for', async () => {
    await openPage(60);

    expect(cards()).toHaveLength(60);
    expect(nextOnes()).not.toBeInTheDocument();
    expect(screen.queryByText(/ sur 60/)).not.toBeInTheDocument();
  });
});
