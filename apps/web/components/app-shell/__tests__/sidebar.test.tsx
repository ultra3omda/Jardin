import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { frenchTab } from '@/lib/api/__tests__/fake-school-routes';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { AuthTenant } from '@/lib/auth/types';

import { Sidebar } from '../sidebar';

const page = vi.hoisted(() => ({ pathname: '/fr/dashboard' }));

vi.mock('next/navigation', () => ({ usePathname: () => page.pathname }));
vi.mock('@/i18n/routing', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => page.pathname,
  Link: ({ onClick, ...props }: ComponentProps<'a'>) => (
    <a
      {...props}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
    />
  ),
}));

/** The back-office around the menu: the button that opens it on a phone, and a page. */
function BackOffice() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir le menu
      </button>
      <Sidebar onLogout={() => {}} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

const opener = () => screen.getByRole('button', { name: 'Ouvrir le menu' });
const phoneMenu = () => screen.queryByRole('dialog', { name: 'Menu' });

const showBackOffice = () => render(<BackOffice />, { wrapper: frenchTab() });

async function openPhoneMenu() {
  const user = userEvent.setup();
  showBackOffice();
  await user.click(opener());
  return { user, menu: within(screen.getByRole('dialog', { name: 'Menu' })) };
}

beforeEach(() => {
  page.pathname = '/fr/dashboard';
  signIn('SCHOOL_ADMIN');
  useAuthStore.setState({
    tenant: { id: 't1', name: 'École du Lac', slug: 'lac', type: 'PRIMARY_SCHOOL' } as AuthTenant,
  });
});

afterEach(closeSchool);

describe('the menu on a phone', () => {
  it('is not in the page while it is closed: Tab does not go through it', () => {
    showBackOffice();
    expect(phoneMenu()).not.toBeInTheDocument();
  });

  it('takes the focus when it opens, and gives it back on Escape', async () => {
    const { user } = await openPhoneMenu();
    expect(phoneMenu()).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');

    expect(phoneMenu()).not.toBeInTheDocument();
    expect(opener()).toHaveFocus();
  });

  it('closes on its button, and on a press around it', async () => {
    const { user, menu } = await openPhoneMenu();
    await user.click(menu.getByRole('button', { name: 'Fermer le menu' }));
    expect(phoneMenu()).not.toBeInTheDocument();

    await user.click(opener());
    await user.click(phoneMenu()!);
    expect(phoneMenu()).not.toBeInTheDocument();
  });

  it('closes once a page is chosen', async () => {
    const { user, menu } = await openPhoneMenu();
    await user.click(menu.getByRole('button', { name: 'Scolarité' }));
    await user.click(menu.getByRole('link', { name: 'Classes' }));
    expect(phoneMenu()).not.toBeInTheDocument();
  });

  it('lets the person change the language', async () => {
    const { menu } = await openPhoneMenu();
    const languages = within(menu.getByRole('group', { name: 'Langue' }));
    expect(languages.getByRole('button', { name: 'العربية' })).toBeInTheDocument();
  });

  it('closes when the screen becomes wide enough for the menu at the side', async () => {
    let becomeWide = () => {};
    const query = {
      matches: false,
      addEventListener: (_: string, listener: () => void) => (becomeWide = listener),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => query),
    );
    await openPhoneMenu();

    query.matches = true;
    act(() => becomeWide());

    await waitFor(() => expect(phoneMenu()).not.toBeInTheDocument());
  });
});

describe('the menu at the side', () => {
  const domain = (name: string) => screen.getByRole('button', { name });
  const pages = (name: string) => screen.queryByRole('navigation', { name });

  it('shows the domain of the page, and follows the person from page to page', async () => {
    const { rerender } = showBackOffice();
    expect(pages('Accueil')).toBeInTheDocument();

    page.pathname = '/fr/billing';
    rerender(<BackOffice />);

    expect(pages('Finance')).toBeInTheDocument();
    expect(domain('Finance')).toHaveAttribute('aria-current', 'true');
  });

  it('lets the person look at another domain until they change page', async () => {
    const user = userEvent.setup();
    const { rerender } = showBackOffice();

    await user.click(domain('Communication'));
    expect(pages('Communication')).toBeInTheDocument();

    page.pathname = '/fr/students';
    rerender(<BackOffice />);
    expect(pages('Scolarité')).toBeInTheDocument();
  });

  it('marks the entry of the page only, not the one above it', () => {
    page.pathname = '/fr/canteen/dishes';
    showBackOffice();

    expect(screen.getByRole('link', { name: 'Plats de la cantine' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Cantine' })).not.toHaveAttribute('aria-current');
  });
});
