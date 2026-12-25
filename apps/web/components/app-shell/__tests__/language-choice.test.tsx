import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserTab, closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToastStore } from '@/lib/ui/use-toast';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import fr from '@/messages/fr/index';

import { LanguageChoice } from '../language-choice';
import { LeaveQuestion } from '../leave-question';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('@/i18n/routing', () => ({
  useRouter: () => router,
  usePathname: () => '/students',
}));

const SAVE = 'PATCH /api/users/me';

const accountIn = (locale: string) => ({
  user: { ...useAuthStore.getState().user!, locale },
  tenant: null,
});

const saves = ({ body }: { body: unknown }) => accountIn((body as { locale: string }).locale);

/** Somebody reads the list of pupils, in one of the languages. */
function read(locale: 'fr' | 'ar', others?: ReactNode) {
  window.history.replaceState(null, '', `/${locale}/students?page=2`);
  render(
    <NextIntlClientProvider locale={locale} messages={fr}>
      <LanguageChoice />
      {others}
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
}

const choose = (name: string) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  router.replace.mockReset();
  useToastStore.getState().clear();
  signIn('PARENT');
});

afterEach(closeSchool);

describe('the choice of a language', () => {
  it('asks first when it would lose what is not saved on the page', async () => {
    const RollCall = () => {
      useUnsavedChanges(true);
      return null;
    };
    const sent = fakeSchoolRoutes({ [SAVE]: saves });
    read(
      'fr',
      <>
        <RollCall />
        <LeaveQuestion />
      </>,
    );

    await choose('English');
    expect(sent).toEqual([]);
    await choose('Quitter sans enregistrer');

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/students?page=2', { locale: 'en' }),
    );
  });

  it('shows the languages under their own names, and which one is on', () => {
    fakeSchoolRoutes({});
    read('ar');

    const names = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual(['Français', 'English', 'Español', 'العربية']);
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Français' })).not.toHaveAttribute('aria-current');
  });

  it('is kept in the account, then opens the very same page in it', async () => {
    const sent = fakeSchoolRoutes({ [SAVE]: saves });
    read('ar');

    await choose('Français');

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/students?page=2', { locale: 'fr' }),
    );
    expect(sent.map(({ body }) => body)).toEqual([{ locale: 'fr' }]);
  });

  it('is remembered by the profile page', async () => {
    fakeSchoolRoutes({ [SAVE]: saves });
    read('fr');

    await choose('العربية');

    await waitFor(() => expect(useAuthStore.getState().user?.locale).toBe('ar'));
  });

  it('changes nothing when it was not kept, and says so', async () => {
    fakeSchoolRoutes({ [SAVE]: () => refuseWith(503, 'UNAVAILABLE') });
    read('ar');

    await choose('Français');

    await waitFor(() => expect(useToastStore.getState().toasts).toHaveLength(1));
    expect(useToastStore.getState().toasts[0]).toMatchObject({
      variant: 'error',
      message: expect.stringContaining("La langue n'a pas été changée."),
    });
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('asks for nothing when that language is on already', async () => {
    const sent = fakeSchoolRoutes({ [SAVE]: saves });
    read('fr');

    await choose('Français');

    expect(sent).toEqual([]);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('does not bring back somebody who signed out meanwhile', async () => {
    fakeSchoolRoutes({
      [SAVE]: (request) => {
        const answer = saves(request);
        useAuthStore.getState().clear();
        return answer;
      },
    });
    read('fr');

    await choose('English');

    await waitFor(() => expect(screen.getByRole('button', { name: 'English' })).toBeEnabled());
    expect(useAuthStore.getState().user).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
