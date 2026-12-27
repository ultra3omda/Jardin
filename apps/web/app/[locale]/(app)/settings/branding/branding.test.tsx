import { DEFAULT_BRAND, hexToHslTriplet, type TenantBrand } from '@ecole-saas/shared';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppShellClient } from '@/app/[locale]/(app)/app-shell-client';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, inSchoolOf, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { queryClient } from '@/lib/api/query-client';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { buildBrandStyleTag } from '@/lib/tenant/brand-style-tag';
import { NOTHING_UNSAVED, useUnsavedWork } from '@/lib/ui/unsaved-work';
import fr from '@/messages/fr/index';

import BrandingSettingsPage from './page';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));
vi.mock('next/navigation', () => ({ usePathname: () => '/fr/settings/branding' }));

const BRANDING = '/api/admin/tenant/branding';
const LOGO = 'https://files.klasso.tn/tenants/t1/logo/old.png';
const STORED: TenantBrand = { ...DEFAULT_BRAND, primaryColor: '#0b7a75', logoUrl: LOGO };

type Routes = Parameters<typeof fakeSchoolRoutes>[0];

/** The page inside the back-office, whose menu and buttons are painted with the brand. */
function openPage(routes: Routes = {}) {
  const { user, tenant } = useAuthStore.getState();
  const sent = fakeSchoolRoutes({
    'POST /api/auth/refresh': () => ({ accessToken: 'token-1', user, tenant }),
    [`GET ${BRANDING}`]: () => STORED,
    [`PATCH ${BRANDING}`]: ({ body }) => ({ ...STORED, ...(body as object) }),
    [`DELETE ${BRANDING}`]: () => DEFAULT_BRAND,
    ...routes,
  });
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <AppShellClient>
        <BrandingSettingsPage />
      </AppShellClient>
    </NextIntlClientProvider>,
  );
  return (method: string) => sent.filter((r) => r.method === method && r.path === BRANDING);
}

const mainColour = () => screen.findByLabelText('Couleur principale');
const write = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const paint = () => document.getElementById('tenant-brand-vars-client')?.textContent;
const paintOf = (brand: Partial<TenantBrand>) => buildBrandStyleTag({ ...STORED, ...brand });
const logoOfTheMenu = () =>
  screen.getByRole('complementary', { name: 'Navigation principale' }).querySelector('img');

/** The shell has an alert of its own, for the notices: this looks in all of them. */
const isTold = (text: string) =>
  waitFor(() =>
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toContainEqual(
      expect.stringContaining(text),
    ),
  );

async function goBackToKlasso() {
  await press("Revenir à l'apparence de Klasso");
  const question = within(screen.getByRole('dialog'));
  await userEvent.click(question.getByRole('button', { name: "Revenir à l'apparence de Klasso" }));
}

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  inSchoolOf('PRIMARY_SCHOOL');
  useAuthStore.setState(({ tenant }) => ({
    tenant: tenant && { ...tenant, brand: { ...STORED } },
  }));
});

afterEach(() => {
  closeSchool();
  useUnsavedWork.setState(NOTHING_UNSAVED);
  queryClient.clear();
});

describe('the look of the school', () => {
  it('applies to the whole back-office as soon as it is saved', async () => {
    const asked = openPage();
    write(await mainColour(), '#123456');
    expect(paint()).toBe(paintOf({}));

    await press('Enregistrer');

    expect(
      await screen.findByText("L'apparence de votre établissement est enregistrée."),
    ).toBeVisible();
    expect(asked('PATCH')[0]?.body).toEqual({ primaryColor: '#123456' });
    expect(paint()).toBe(paintOf({ primaryColor: '#123456' }));
    expect(useAuthStore.getState().tenant).toMatchObject({ id: 't1', name: 'École du test' });
  });

  it('keeps what is being typed when the session is renewed', async () => {
    const asked = openPage();
    write(await mainColour(), '#123456');

    const { user, tenant } = useAuthStore.getState();
    useAuthStore.getState().setRenewedSession({ accessToken: 'newer', user: user!, tenant });

    expect(await mainColour()).toHaveValue('#123456');
    expect(asked('GET')).toHaveLength(1);
  });

  it('says which colour is not one, and sends nothing', async () => {
    const asked = openPage();
    write(await mainColour(), 'red');

    await press('Enregistrer');

    expect(await mainColour()).toBeInvalid();
    expect(await mainColour()).toHaveAccessibleDescription(/six chiffres/);
    expect(asked('PATCH')).toHaveLength(0);
  });

  it('says why it is not saved, and keeps what was chosen', async () => {
    openPage({ [`PATCH ${BRANDING}`]: () => refuseWith(503, 'DATABASE_BUSY', 'Occupé.') });
    write(await mainColour(), '#123456');

    await press('Enregistrer');

    await isTold("L'apparence de votre établissement n'a pas changé.");
    expect(await mainColour()).toHaveValue('#123456');
    expect(paint()).toBe(paintOf({}));
    expect(screen.queryByText(/est enregistrée/)).not.toBeInTheDocument();
  });

  it('offers no form while the look in place is not known: saving would replace it', async () => {
    let isDown = true;
    openPage({
      [`GET ${BRANDING}`]: () => (isDown ? refuseWith(503, 'DATABASE_BUSY', 'Occupé.') : STORED),
    });
    const retry = await screen.findByRole('button', { name: 'Réessayer' }, { timeout: 4000 });
    expect(screen.queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument();

    isDown = false;
    await userEvent.click(retry);

    expect(await mainColour()).toHaveValue(STORED.primaryColor);
  });
});

describe('what is chosen and not saved', () => {
  const unsaved = () => useUnsavedWork.getState().holders.size;

  it('is held: leaving would lose it', async () => {
    openPage();
    write(await mainColour(), '#123456');
    expect(unsaved()).toBe(1);

    await press('Enregistrer');

    await screen.findByText(/est enregistrée/);
    expect(unsaved()).toBe(0);
  });
});

describe('what is chosen while the rest is being saved', () => {
  it('stays, and can be saved in its turn', async () => {
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    const asked = openPage({
      [`PATCH ${BRANDING}`]: ({ body }) =>
        answered.then(() => ({ ...STORED, ...(body as object) })),
    });
    write(await mainColour(), '#123456');
    await press('Enregistrer');

    write(screen.getByLabelText('Couleur secondaire'), '#654321');
    answer();

    // The button keeps its name and turns while it saves: it is no longer busy once answered.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Enregistrer' })).not.toHaveAttribute('aria-busy'),
    );
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
    expect(screen.getByLabelText('Couleur secondaire')).toHaveValue('#654321');
    expect(screen.queryByText(/est enregistrée/)).not.toBeInTheDocument();
    await press('Enregistrer');
    await waitFor(() => expect(asked('PATCH')[1]?.body).toEqual({ secondaryColor: '#654321' }));
  });
});

describe('what a colleague changes while the page is open', () => {
  const COLLEAGUES_LOGO = 'https://files.klasso.tn/tenants/t1/logo/colleague.png';

  it('is neither held here nor put back as it was', async () => {
    let stored = STORED;
    const asked = openPage({
      [`GET ${BRANDING}`]: () => stored,
      [`PATCH ${BRANDING}`]: ({ body }) => ({ ...stored, ...(body as object) }),
    });
    await mainColour();
    stored = { ...STORED, logoUrl: COLLEAGUES_LOGO };
    await act(() => queryClient.invalidateQueries({ queryKey: ['branding'] }));
    expect(asked('GET')).toHaveLength(2);
    expect(useUnsavedWork.getState().holders.size).toBe(0);

    write(await mainColour(), '#123456');
    await press('Enregistrer');

    await waitFor(() => expect(logoOfTheMenu()).toHaveAttribute('src', COLLEAGUES_LOGO));
    expect(asked('PATCH')[0]?.body).toEqual({ primaryColor: '#123456' });
  });
});

describe('going back to the look of Klasso', () => {
  it('asks first, then applies at once', async () => {
    openPage();
    await mainColour();
    expect(logoOfTheMenu()).toHaveAttribute('src', LOGO);

    await goBackToKlasso();

    await waitFor(() => expect(paint()).toBe(buildBrandStyleTag(DEFAULT_BRAND)));
    expect(await mainColour()).toHaveValue(DEFAULT_BRAND.primaryColor);
    expect(logoOfTheMenu()).toBeNull();
  });

  it('leaves everything as it was when it fails, and says so', async () => {
    openPage({ [`DELETE ${BRANDING}`]: () => refuseWith(503, 'DATABASE_BUSY', 'Occupé.') });
    await mainColour();

    await goBackToKlasso();

    await isTold("L'apparence de votre établissement n'a pas changé.");
    expect(await mainColour()).toHaveValue(STORED.primaryColor);
    expect(paint()).toBe(paintOf({}));
    expect(screen.queryByText(/est enregistrée/)).not.toBeInTheDocument();
  });
});

describe('the logo', () => {
  const NEW_LOGO = 'https://files.klasso.tn/tenants/t1/logo/new.png';
  const picture = (type: string, size = 10) => new File([new Uint8Array(size)], 'logo', { type });
  const choose = async (file: File) =>
    fireEvent.change(await screen.findByLabelText('Fichier du logo'), {
      target: { files: [file] },
    });

  const storage = {
    [`POST ${BRANDING}/upload-url`]: () => ({
      uploadUrl: 'https://storage.test/logo',
      finalUrl: NEW_LOGO,
    }),
    'PUT https://storage.test/logo': () => null,
  };

  it('is sent, then shown in the menu once it is saved', async () => {
    const asked = openPage(storage);

    await choose(picture('image/png'));
    expect(await screen.findByText("Image envoyée. Enregistrez pour l'appliquer.")).toBeVisible();
    expect(logoOfTheMenu()).toHaveAttribute('src', LOGO);
    await press('Enregistrer');

    await waitFor(() => expect(logoOfTheMenu()).toHaveAttribute('src', NEW_LOGO));
    expect(asked('PATCH')[0]?.body).toEqual({ logoUrl: NEW_LOGO });
  });

  it('can be taken off', async () => {
    const asked = openPage();
    await mainColour();

    await press('Retirer le logo');
    await press('Enregistrer');

    await waitFor(() => expect(logoOfTheMenu()).toBeNull());
    expect(asked('PATCH')[0]?.body).toEqual({ logoUrl: null });
  });

  it('says what is wrong with a file before sending it', async () => {
    openPage(storage);

    await choose(picture('application/pdf'));
    await isTold('PNG, JPEG ou SVG');

    await choose(picture('image/png', 500 * 1024 + 1));
    await isTold('500 Ko');
  });

  it('is not the photo of a child, says a nursery in its own words', async () => {
    inSchoolOf('KINDERGARTEN');
    openPage();

    expect(await screen.findByText(/Pas de photo d'enfant/)).toBeInTheDocument();
  });

  it('says that it could not be sent', async () => {
    openPage({
      [`POST ${BRANDING}/upload-url`]: () => refuseWith(503, 'R2_NOT_CONFIGURED', 'Indisponible.'),
    });

    await choose(picture('image/png'));

    await isTold("Le logo n'est pas envoyé.");
  });
});

describe('the preview of the colours', () => {
  /** The box of examples, and the element that holds their colours. */
  const examples = () =>
    screen.getByText('Bouton principal').closest<HTMLElement>('[aria-hidden="true"]')!;
  const painted = (name: string) => examples().parentElement!.style.getPropertyValue(name);

  it('is made of the button, the link, the tabs and the status of the pages', async () => {
    openPage();
    await mainColour();
    const shown = within(examples());

    expect(shown.getByRole('button', { name: 'Bouton principal', hidden: true })).toBeVisible();
    expect(shown.getByRole('button', { name: 'Bouton secondaire', hidden: true })).toBeVisible();
    expect(shown.getByText('Exemple de lien')).toBeVisible();
    expect(shown.getByRole('tab', { name: 'Onglet choisi', hidden: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // A status keeps its green, its shape and its word, whatever the school chooses.
    const present = shown.getByText('Présent');
    expect(present).toHaveAttribute('data-status', 'positive');
    expect(present.querySelector('svg')).not.toBeNull();
    expect(screen.getByText(/gardent leurs couleurs/)).toBeVisible();
  });

  it('only shows: nothing in it is reached by the keyboard, a click or a screen reader', async () => {
    openPage();
    await mainColour();

    expect(examples()).toHaveAttribute('inert');
    expect(screen.queryByRole('button', { name: 'Bouton principal' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });

  it('takes the colour being typed before anything is saved, and leaves the page as it is', async () => {
    openPage();
    write(await mainColour(), '#123456');

    expect(painted('--primary')).toBe(hexToHslTriplet('#123456'));
    expect(paint()).toBe(paintOf({}));
  });

  it('keeps the colour before while one is half typed', async () => {
    openPage();
    write(await mainColour(), '#12');

    expect(painted('--primary')).toBe(hexToHslTriplet(STORED.primaryColor));
  });

  it('shows the colours of Klasso when they are typed over those of the school', async () => {
    openPage();
    write(await mainColour(), DEFAULT_BRAND.primaryColor);

    expect(painted('--primary')).toBe(hexToHslTriplet(DEFAULT_BRAND.primaryColor));
  });

  it('says that the text of a pale colour is darkened, and shows the tint', async () => {
    openPage();
    write(await mainColour(), '#123456');
    expect(screen.queryByText(/Cette couleur est claire/)).not.toBeInTheDocument();

    write(await mainColour(), '#ffe680');

    expect(await screen.findByText(/Cette couleur est claire/)).toBeVisible();
    expect(screen.getByText('Teinte employée pour le texte.')).toBeVisible();
    expect(painted('--primary-text')).not.toBe(painted('--primary'));
  });
});

describe('the button that saves the look', () => {
  it('has nothing to save until a colour or a picture changes', async () => {
    openPage();
    await mainColour();
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();

    write(await mainColour(), '#123456');

    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
  });
});
