import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserTab, closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import type { SentRequest } from '@/lib/api/__tests__/fake-school-routes';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import fr from '@/messages/fr/index';

import ProfilePage from './page';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('@/i18n/routing', () => ({
  useRouter: () => router,
  usePathname: () => '/profile',
}));

const PROFILE = 'PATCH /api/users/me';
const EXPORT = 'POST /api/users/me/export';

const saved = ({ body }: SentRequest) => ({
  user: { ...useAuthStore.getState().user!, ...(body as object) },
  tenant: null,
});

interface Visit {
  role?: UserRole;
  /** The language the page is read in. */
  locale?: 'fr' | 'ar';
  /** The one of the account. */
  chosen?: 'fr' | 'es';
}

/** The page of somebody, and what it asked the server. */
function openProfile(
  routes: Parameters<typeof fakeSchoolRoutes>[0] = {},
  { role = 'PARENT', locale = 'fr', chosen = 'fr' }: Visit = {},
) {
  window.history.replaceState(null, '', `/${locale}/profile`);
  signIn(role);
  useAuthStore.setState(({ user }) => ({ user: user && { ...user, locale: chosen } }));
  const sent = fakeSchoolRoutes({
    'GET /api/users/me/sessions': () => [],
    'GET /api/users/me/notification-preferences': () => ({
      pushEnabled: true,
      emailNotificationsEnabled: true,
      pushRegistered: false,
    }),
    ...routes,
  });
  render(
    <NextIntlClientProvider locale={locale} messages={fr}>
      <ProfilePage />
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
  return () => sent.filter(({ method }) => method !== 'GET');
}

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const language = () => screen.getByRole('combobox', { name: 'Langue' });

beforeEach(() => router.replace.mockReset());
afterEach(closeSchool);

describe('the language, in the profile', () => {
  it('applies at once: the page opens again in it', async () => {
    const written = openProfile({ [PROFILE]: saved }, { locale: 'ar' });

    await userEvent.selectOptions(language(), 'English');
    await press('Enregistrer');

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/profile', { locale: 'en' }));
    expect(written()[0]?.body).toMatchObject({ locale: 'en' });
  });

  it('takes somebody back to French, even when their account was in French already', async () => {
    openProfile({ [PROFILE]: saved }, { locale: 'ar' });

    await userEvent.selectOptions(language(), 'Français');
    await press('Enregistrer');

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/profile', { locale: 'fr' }));
  });

  it('is the one of the page for whoever never chose one: a new name does not change it', async () => {
    const written = openProfile({ [PROFILE]: saved }, { locale: 'ar' });
    expect(language()).toHaveValue('ar');

    await userEvent.type(screen.getByLabelText('Prénom'), 'a');
    await press('Enregistrer');

    await screen.findByText('Vos informations sont enregistrées.');
    expect(written()[0]?.body).toMatchObject({ locale: 'ar' });
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shows the one chosen for the account, whatever the page is read in', () => {
    openProfile({}, { chosen: 'es' });
    expect(language()).toHaveValue('es');
  });

  it('leaves the page where it is when only a name changes, and confirms it', async () => {
    openProfile({ [PROFILE]: saved });

    await userEvent.clear(screen.getByLabelText('Prénom'));
    await userEvent.type(screen.getByLabelText('Prénom'), 'Amira');
    await press('Enregistrer');

    expect(await screen.findByText('Vos informations sont enregistrées.')).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user?.firstName).toBe('Amira');
  });

  it('stays as it was, with the reason, when the server refuses', async () => {
    openProfile({ [PROFILE]: () => refuseWith(503, 'UNAVAILABLE') });

    await userEvent.selectOptions(language(), 'العربية');
    await press('Enregistrer');

    expect(await screen.findByRole('alert')).toHaveTextContent(fr.errors.status.unavailable);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('does not save a name made of spaces', async () => {
    const written = openProfile({ [PROFILE]: saved });

    await userEvent.clear(screen.getByLabelText('Nom'));
    await userEvent.type(screen.getByLabelText('Nom'), '   ');
    await press('Enregistrer');

    expect(await screen.findByText('Nom requis')).toBeInTheDocument();
    expect(written()).toEqual([]);
  });
});

describe('the export of one’s own data', () => {
  const file = vi.hoisted(() => ({ name: '', content: null as Blob | null }));

  beforeEach(() => {
    file.name = '';
    vi.stubGlobal('URL', Object.assign(URL, { revokeObjectURL: vi.fn() }));
    URL.createObjectURL = vi.fn((content: Blob) => {
      file.content = content;
      return 'blob:file';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      file.name = this.download;
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('saves the file, and says under which name', async () => {
    const data = { generatedAt: '2026-12-23T10:00:00.000Z', account: { firstName: 'Amira' } };
    openProfile({ [EXPORT]: () => data });

    await press('Télécharger mes données');

    const answer = await screen.findByText(/Vos données sont dans le fichier/);
    expect(file.name).toMatch(/^mes-donnees-klasso-\d{4}-\d{2}-\d{2}\.json$/);
    expect(answer).toHaveTextContent(file.name);
    expect(file.content?.type).toBe('application/json');
    expect(JSON.parse(await textOf(file.content!))).toEqual(data);
  });

  it('says why there is none', async () => {
    openProfile({ [EXPORT]: () => refuseWith(403, 'DEMO_ACCOUNT_SHARED') });

    await press('Télécharger mes données');

    expect(await screen.findByRole('alert')).toHaveTextContent(/partagé entre les visiteurs/);
    expect(file.name).toBe('');
  });

  it('asks somebody who took it three times to wait an hour, and not a minute', async () => {
    openProfile({ [EXPORT]: () => refuseWith(429, 'TOO_MANY_REQUESTS') });

    await press('Télécharger mes données');

    const refusal = await screen.findByRole('alert');
    expect(refusal).toHaveTextContent(/trois fois en une heure\. Réessayez dans une heure\.$/);
    expect(refusal).not.toHaveTextContent(/minute/);
  });

  it.each([
    ['PARENT', /factures de vos enfants/, /fiches de paie/],
    ['TEACHER', /fiches de paie/, /factures/],
    ['STAFF', /contrats/, /factures/],
    ['SCHOOL_ADMIN', /messages que vous avez envoyés/, /factures|fiches de paie/],
  ] as const)('tells a %s what they will find in it', (role, present, absent) => {
    openProfile({}, { role });

    const section = screen.getByRole('region', { name: 'Télécharger mes données' });

    expect(section).toHaveTextContent(present);
    expect(section).not.toHaveTextContent(absent);
    expect(section).not.toHaveTextContent(/intégralité|ZIP/);
  });
});

const textOf = (blob: Blob): Promise<string> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
