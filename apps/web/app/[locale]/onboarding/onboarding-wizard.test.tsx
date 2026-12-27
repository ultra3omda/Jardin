import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  latinWords,
  LOCALES,
  MESSAGES,
  renderInLocale,
} from '@/lib/test-utils/render-in-locale';
import { fakeApi, jsonAnswer, noNetwork, sessionOf } from '@/lib/auth/__tests__/fake-api';
import { hardNavigate } from '@/lib/auth/navigation';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { OnboardingWizard } from './onboarding-wizard';

const replace = vi.fn();

vi.mock('@/lib/auth/navigation', () => ({ hardNavigate: vi.fn() }));
vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ replace }) }));

const STATUS = {
  completed: false,
  organization: { id: 'school', name: 'École des Oliviers' },
  brand: { primaryColor: '#0b7a75', secondaryColor: '#16213a', logoUrl: null },
};
const T = MESSAGES.fr.onboarding;

/** A school that waits for its director, whose answers a test can replace. */
function newSchool() {
  const school = {
    status: async (): Promise<Response> => jsonAnswer(200, STATUS),
    complete: async (): Promise<Response> => jsonAnswer(201, { ...STATUS, completed: true }),
    uploadUrl: async (): Promise<Response> =>
      jsonAnswer(201, {
        uploadUrl: 'https://storage.test/put',
        finalUrl: 'https://files.test/logo.png',
      }),
    storage: async (): Promise<Response> => jsonAnswer(200),
  };
  const api = fakeApi();
  api.answer = async ({ path }) => {
    if (path.endsWith('/onboarding/status')) return school.status();
    if (path.endsWith('/onboarding/complete')) return school.complete();
    if (path.endsWith('/branding/upload-url')) return school.uploadUrl();
    if (path.startsWith('https://storage.test')) return school.storage();
    return jsonAnswer(404);
  };
  return { api, school };
}

const button = (name: string) => screen.findByRole('button', { name });
const nameField = () => screen.findByLabelText<HTMLInputElement>(new RegExp(T.name));
const sent = (api: ReturnType<typeof fakeApi>) =>
  api.to('/api/onboarding/complete').map(({ body }) => JSON.parse(String(body)));

beforeEach(() => {
  window.history.replaceState(null, '', '/fr/onboarding');
  vi.mocked(hardNavigate).mockReset();
  replace.mockReset();
});

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('the setup of a new school', () => {
  it('saves the name, then opens the application with the renewed session', async () => {
    const { api } = newSchool();
    renderInLocale(<OnboardingWizard />, 'fr');

    await userEvent.type(await nameField(), ' de Sousse');
    await userEvent.click(await button(T.submit));

    // The school is saved: it is said first, and the application opens when the director asks.
    expect(await screen.findByRole('heading', { name: T.readyTitle })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    await userEvent.click(await button(T.open));

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    // The colours were left as they were: the school goes on following those of Klasso.
    expect(sent(api)).toEqual([{ name: 'École des Oliviers de Sousse' }]);
    expect(api.to('/api/auth/refresh')).toHaveLength(2);
  });

  it('saves the colour that was changed, and not the other one', async () => {
    const { api } = newSchool();
    renderInLocale(<OnboardingWizard />, 'fr');

    const colour = await screen.findByLabelText<HTMLInputElement>(T.primaryColor);
    await userEvent.clear(colour);
    await userEvent.type(colour, '#7a30ff');
    await userEvent.click(await button(T.submit));

    await waitFor(() => expect(sent(api)).toHaveLength(1));
    expect(sent(api)[0].brand).toEqual({ primaryColor: '#7a30ff' });
  });

  it('is skipped when it is already done, and for those who do not run the school', async () => {
    newSchool().school.status = async () => jsonAnswer(200, { ...STATUS, completed: true });
    renderInLocale(<OnboardingWizard />, 'fr');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));

    cleanup();
    replace.mockReset();
    const teacher = sessionOf('fresh');
    newSchool().api.refresh = async () =>
      jsonAnswer(200, { ...teacher, user: { ...teacher.user, role: 'TEACHER' } });
    useAuthStore.getState().clear();
    renderInLocale(<OnboardingWizard />, 'fr');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
  });

  it('can be tried again, or left, when it could not be loaded', async () => {
    const { school } = newSchool();
    const answer = school.status;
    school.status = noNetwork;
    renderInLocale(<OnboardingWizard />, 'fr');

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.fr.errors.network);
    expect(await button(MESSAGES.fr.errors.session.signOut)).toBeVisible();

    school.status = answer;
    await userEvent.click(await button(MESSAGES.fr.common.retry));
    expect(await nameField()).toHaveValue('École des Oliviers');
  });

  it('says why it was not saved, and keeps what was typed', async () => {
    const { school } = newSchool();
    school.complete = noNetwork;
    renderInLocale(<OnboardingWizard />, 'fr');
    await userEvent.type(await nameField(), ' de Sousse');
    await userEvent.click(await button(T.submit));

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.fr.errors.network);
    expect(await nameField()).toHaveValue('École des Oliviers de Sousse');
    expect(await button(T.submit)).toBeEnabled();
    expect(replace).not.toHaveBeenCalled();
  });

  it('keeps the name of its button while it saves, and saves once', async () => {
    const { api, school } = newSchool();
    school.complete = () => new Promise(() => {});
    renderInLocale(<OnboardingWizard />, 'fr');

    await userEvent.click(await button(T.submit));
    const saving = await button(T.submit);
    await waitFor(() => expect(saving).toHaveAttribute('aria-busy', 'true'));
    await userEvent.click(saving);

    expect(api.to('/api/onboarding/complete')).toHaveLength(1);
  });

  it('refuses a colour that is not one, under its field, without asking the server', async () => {
    const { api } = newSchool();
    renderInLocale(<OnboardingWizard />, 'fr');
    const colour = await screen.findByLabelText<HTMLInputElement>(T.primaryColor);
    await userEvent.clear(colour);
    await userEvent.type(colour, '#12');
    await userEvent.click(await button(T.submit));

    expect(colour).toHaveAccessibleDescription(T.invalidColor);
    expect(sent(api)).toEqual([]);
  });

  it('sends the logo to the storage, and saves its address', async () => {
    const { api } = newSchool();
    renderInLocale(<OnboardingWizard />, 'fr');
    const logo = new File(['x'], 'logo.png', { type: 'image/png' });
    await userEvent.upload(await screen.findByLabelText(new RegExp(T.logo)), logo);

    expect(await screen.findByText(T.logoReady)).toBeVisible();
    await userEvent.click(await button(T.submit));
    await waitFor(() => expect(sent(api)[0].brand.logoUrl).toBe('https://files.test/logo.png'));
  });

  it('goes on without the logo when it could not be sent', async () => {
    const { api, school } = newSchool();
    school.storage = noNetwork;
    renderInLocale(<OnboardingWizard />, 'fr');
    const logo = new File(['x'], 'logo.png', { type: 'image/png' });
    await userEvent.upload(await screen.findByLabelText(new RegExp(T.logo)), logo);

    expect(await screen.findByRole('alert')).toHaveTextContent(T.logoLater);
    await userEvent.click(await button(T.submit));
    await waitFor(() => expect(sent(api)).toEqual([{ name: 'École des Oliviers' }]));
  });

  it('lets the person sign out', async () => {
    const { api } = newSchool();
    renderInLocale(<OnboardingWizard />, 'fr');
    await userEvent.click(await button(MESSAGES.fr.errors.session.signOut));

    await waitFor(() => expect(api.to('/api/auth/logout')).toHaveLength(1));
    expect(hardNavigate).toHaveBeenCalledWith('/fr/login');
  });

  it.each(LOCALES)('is written in the language of the page (%s)', async (locale) => {
    const { school } = newSchool();
    school.status = async () =>
      jsonAnswer(200, {
        ...STATUS,
        organization: { ...STATUS.organization, name: 'مدرسة الزيتون' },
      });
    const { container } = renderInLocale(<OnboardingWizard />, locale);

    expect(
      await screen.findByRole('heading', { name: MESSAGES[locale].onboarding.title }),
    ).toBeVisible();
    if (locale === 'ar') expect(latinWords(container)).toEqual([]);
  });
});
