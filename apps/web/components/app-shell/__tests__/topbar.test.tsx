import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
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
import fr from '@/messages/fr/index';

import { Topbar } from '../topbar';

const push = vi.fn();
vi.mock('@/i18n/routing', () => ({
  useRouter: () => ({ push }),
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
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
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <Topbar onMenuClick={() => {}} isMenuOpen={false} {...props} />
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
  return userEvent.setup();
}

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
    expect(screen.getByRole('link', { name: /^Mon profil/ })).toHaveTextContent(name);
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

  it('leads to the profile of the person, whose role is written in words', () => {
    showTopbar('COMMERCIAL');
    const profile = screen.getByRole('link', { name: /^Mon profil/ });
    expect(profile).toHaveAttribute('href', '/profile');
    expect(profile).toHaveTextContent(/ Commercial$/);
  });
});
