import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserTab, closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import type { SentRequest } from '@/lib/api/__tests__/fake-school-routes';
import type { AuthTenant, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { MESSAGES } from '@/lib/test-utils/in-locale';
import { NOTHING_UNSAVED, useUnsavedWork } from '@/lib/ui/unsaved-work';

import ProfilePage from './page';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('@/i18n/routing', () => ({
  useRouter: () => router,
  usePathname: () => '/profile',
}));

const { fr } = MESSAGES;
const PROFILE = 'PATCH /api/users/me';
const EXPORT = 'POST /api/users/me/export';

const saved = ({ body }: SentRequest) => ({
  user: { ...useAuthStore.getState().user!, ...(body as object) },
  tenant: null,
});

interface Visit {
  role?: UserRole;
  /** The language of the address of the page. */
  locale?: 'fr' | 'ar' | 'en';
  /** The one of its texts: French, so that the tests read the same words, unless they are about them. */
  texts?: 'fr' | 'en';
  /** The one of the account. */
  chosen?: 'fr' | 'es';
}

/** The page of somebody, and what it asked the server. */
function openProfile(
  routes: Parameters<typeof fakeSchoolRoutes>[0] = {},
  { role = 'PARENT', locale = 'fr', texts = 'fr', chosen = 'fr' }: Visit = {},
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
    <NextIntlClientProvider locale={locale} messages={MESSAGES[texts]}>
      <ProfilePage />
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
  return () => sent.filter(({ method }) => method !== 'GET');
}

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const language = () => screen.getByRole('combobox', { name: 'Langue' });

/** What would be lost by leaving the page. */
const unsaved = () => [...useUnsavedWork.getState().holders.values()];

beforeEach(() => router.replace.mockReset());
afterEach(() => {
  closeSchool();
  useUnsavedWork.setState(NOTHING_UNSAVED);
});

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

  it('is all that is sent when nothing else changed: the school may have corrected the name', async () => {
    const written = openProfile({ [PROFILE]: saved });

    await userEvent.selectOptions(language(), 'English');
    await press('Enregistrer');

    await waitFor(() => expect(written()[0]?.body).toEqual({ locale: 'en' }));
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

    await waitFor(() =>
      expect(screen.getByLabelText('Nom')).toHaveAccessibleDescription('Ce champ est obligatoire.'),
    );
    expect(written()).toEqual([]);
  });
});

describe('what is typed in the profile', () => {
  it('is held until it is saved: leaving would lose it', async () => {
    openProfile({ [PROFILE]: saved });
    expect(unsaved()).toEqual([]);

    await userEvent.type(screen.getByLabelText('Prénom'), 'a');
    expect(unsaved()).toEqual(['typed']);
    await press('Enregistrer');

    await screen.findByText('Vos informations sont enregistrées.');
    expect(unsaved()).toEqual([]);
  });

  it('stays, and is held, when it is typed while the rest is being saved', async () => {
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    openProfile({ [PROFILE]: (request) => answered.then(() => saved(request)) });
    await userEvent.type(screen.getByLabelText('Prénom'), 'a');
    await press('Enregistrer');

    await userEvent.type(screen.getByLabelText('Nom'), ' Trabelsi');
    answer();

    // The button keeps its name and turns while it saves: it is no longer busy once answered.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Enregistrer' })).not.toHaveAttribute('aria-busy'),
    );
    const { lastName } = useAuthStore.getState().user!;
    expect(screen.getByLabelText('Nom')).toHaveValue(`${lastName} Trabelsi`);
    expect(unsaved()).toEqual(['typed']);
    expect(screen.queryByText('Vos informations sont enregistrées.')).not.toBeInTheDocument();
  });

  it('is held for a new password too: it would not have changed', async () => {
    openProfile();

    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'a');

    expect(unsaved()).toEqual(['typed']);
  });
});

describe('a new address', () => {
  it.each([
    ['PARENT', /demandez-le à la direction/],
    ['TEACHER', /demandez-le à la direction/],
    ['SCHOOL_ADMIN', /écrivez à support@klasso\.tn/],
  ] as const)('is asked by a %s of whoever can change it', (role, way) => {
    openProfile({}, { role });

    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription(way);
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

  it('names it in the language of the page', async () => {
    openProfile({ [EXPORT]: () => ({}) }, { locale: 'en', texts: 'en' });

    await press('Download my data');

    expect(await screen.findByText(/Your data is in the file/)).toHaveTextContent(file.name);
    expect(file.name).toMatch(/^my-klasso-data-\d{4}-\d{2}-\d{2}\.json$/);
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

describe('the page of one’s own account', () => {
  const inSchool = (name: string) =>
    act(() => useAuthStore.setState({ tenant: { name, type: 'PRIMARY_SCHOOL' } as AuthTenant }));

  it('says who it is about: their name, their role in words and their school', () => {
    openProfile({}, { role: 'TEACHER' });
    inSchool('École Les Jasmins');

    expect(screen.getByText('Test TEACHER')).toBeInTheDocument();
    const role = screen.getByText('Enseignant');
    expect(role).toBeInTheDocument();
    // In words and in quiet ink: a role is not a status.
    expect(role.closest('[data-status]')).toBeNull();
    expect(screen.getByText('École Les Jasmins')).toBeInTheDocument();
  });

  it('has one title, then its sections in the order of the mobile app', () => {
    openProfile();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mon profil');
    expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual([
      'Informations personnelles',
      'Notifications',
      'Sécurité',
      'Mes données',
      'Zone sensible',
    ]);
  });

  it('ends with the deletion of the account, which says what it does and who can undo it', () => {
    openProfile();

    expect(screen.getAllByRole('button').at(-1)).toHaveTextContent('Supprimer mon compte');
    const closing = screen.getByRole('region', { name: 'Suppression du compte' });
    // The account is closed, not erased: the direction of the school can open it again.
    expect(closing).toHaveTextContent(
      'Votre compte est fermé aussitôt. Vous ne pourrez pas le rouvrir vous-même : seule la direction de votre établissement le peut.',
    );
    expect(closing).not.toHaveTextContent(/définitive/);
  });

  it.each([
    ['TEACHER', true],
    ['PARENT', false],
  ] as const)('tells a %s what becomes of their staff file: %s', async (role, isTold) => {
    openProfile({}, { role });

    await press('Supprimer mon compte');

    const words = screen.queryByText(/contrat et vos congés restent au dossier/);
    expect(Boolean(words)).toBe(isTold);
  });

  it('turns a way of being told on and off with a switch, and sends that choice alone', async () => {
    const PREFERENCES = '/api/users/me/notification-preferences';
    const known = { pushEnabled: true, emailNotificationsEnabled: true, pushRegistered: false };
    const written = openProfile({
      [`GET ${PREFERENCES}`]: () => known,
      [`PATCH ${PREFERENCES}`]: ({ body }) => ({ ...known, ...(body as object) }),
    });
    const byEmail = await screen.findByRole('switch', { name: 'Notifications par e-mail' });
    expect(byEmail).toBeChecked();
    expect(byEmail).toHaveAccessibleDescription("Envoyées à l'adresse de votre compte.");

    await userEvent.click(byEmail);

    await waitFor(() => expect(byEmail).not.toBeChecked());
    expect(written()[0]?.body).toEqual({ emailNotificationsEnabled: false });
  });

  it('shows no wheel while the devices and the choices are on their way', async () => {
    openProfile({ 'GET /api/users/me/sessions': () => new Promise(() => {}) });

    expect(screen.getByRole('status', { name: 'Chargement des appareils…' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(document.querySelector('.animate-spin')).toBeNull();
  });
});
