import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeNotifications } from '@/components/notifications/__tests__/fake-notifications';
import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import type { AuthTenant, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { holdUnsaved, NOTHING_UNSAVED, useUnsavedWork } from '@/lib/ui/unsaved-work';

import { Topbar } from '../topbar';

const push = vi.fn();
vi.mock('@/i18n/routing', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/students',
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

function showTopbar(
  role: UserRole = 'SCHOOL_ADMIN',
  props: Partial<ComponentProps<typeof Topbar>> = {},
) {
  signIn(role);
  useAuthStore.setState({
    tenant: { id: 't1', name: 'École du Lac', slug: 'lac', type: 'PRIMARY_SCHOOL' } as AuthTenant,
  });
  fakeSchoolApi(fakeNotifications([]).routes);
  render(<Topbar onMenuClick={() => {}} isMenuOpen={false} onLogout={() => {}} {...props} />, {
    wrapper: browserTab(),
  });
  return userEvent.setup();
}

/** The button of the person, under which everything that is theirs opens. */
const person = () =>
  screen
    .getAllByRole('button')
    .find(
      (button) =>
        button.hasAttribute('aria-expanded') &&
        !button.hasAttribute('aria-haspopup') &&
        !button.hasAttribute('aria-label'),
    )!;

const searchButton = () => screen.getByRole('button', { name: 'Rechercher une page ou un élève' });

afterEach(() => {
  closeSchool();
  useUnsavedWork.setState(NOTHING_UNSAVED);
  push.mockReset();
  vi.restoreAllMocks();
});

describe('Topbar', () => {
  it('says whether the menu of a phone is open', () => {
    showTopbar('SCHOOL_ADMIN', { isMenuOpen: true });
    const menu = screen.getByRole('button', { name: 'Ouvrir le menu' });
    expect(menu).toHaveAttribute('aria-haspopup', 'dialog');
    expect(menu).toHaveAttribute('aria-expanded', 'true');
  });

  it.each([
    ['SCHOOL_ADMIN', 'Direction'],
    ['STAFF', 'Personnel'],
    ['SUPER_ADMIN', 'Équipe Klasso'],
  ] as const)('names a %s as the other pages do: %s', (role, name) => {
    showTopbar(role);
    expect(person()).toHaveTextContent(name);
  });

  it('opens the search, which leads to the chosen page', async () => {
    const user = showTopbar();
    await user.click(searchButton());
    await user.keyboard('classes{Enter}');
    expect(push).toHaveBeenCalledWith('/classes');
  });

  it('leads there only once the person agrees to lose what is not saved', async () => {
    holdUnsaved('roll-call', 'typed');
    const user = showTopbar();
    await user.click(searchButton());
    await user.keyboard('classes{Enter}');
    expect(push).not.toHaveBeenCalled();

    useUnsavedWork.getState().asked?.();
    expect(push).toHaveBeenCalledWith('/classes');
  });

  it.each([
    ['Win32', 'Ctrl K'],
    ['MacIntel', '⌘K'],
  ])('shows the shortcut of the computer: %s → %s', (platform, shortcut) => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
    showTopbar();
    expect(searchButton()).toHaveTextContent(shortcut);
  });

  it('opens, under the name of the person, their profile, their language and the way out', async () => {
    const onLogout = vi.fn();
    const user = showTopbar('COMMERCIAL', { onLogout });
    expect(person()).toHaveTextContent(/ Commercial$/);
    expect(person()).toHaveAttribute('aria-expanded', 'false');

    await user.click(person());
    expect(person()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Mon profil' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('button', { name: 'العربية' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    expect(onLogout).toHaveBeenCalledOnce();
  });

  it.each(['Se déconnecter', 'العربية'])(
    'leaves the focus on the person, where a question gives it back: %s',
    async (choice) => {
      holdUnsaved('roll-call', 'typed');
      const user = showTopbar();
      await user.click(person());
      await user.click(screen.getByRole('button', { name: choice }));
      expect(person()).toHaveFocus();
    },
  );

  it('closes that menu on Escape, on a press elsewhere, and once the profile is chosen', async () => {
    const user = showTopbar();
    const isOpen = () => screen.queryByRole('link', { name: 'Mon profil' }) !== null;

    await user.click(person());
    await user.keyboard('{Escape}');
    expect(isOpen()).toBe(false);
    expect(person()).toHaveFocus();

    await user.click(person());
    await user.click(document.body);
    expect(isOpen()).toBe(false);

    await user.click(person());
    await user.click(screen.getByRole('link', { name: 'Mon profil' }));
    expect(isOpen()).toBe(false);
  });
});
