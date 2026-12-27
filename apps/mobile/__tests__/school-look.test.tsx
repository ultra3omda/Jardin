/** "Réglages" on the phone of the direction: the colours and the logo of the school. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';
import { Platform } from 'react-native';

import ManageSettingsScreen from '@/app/(app)/manage/settings';
import { useAuthStore } from '@/lib/auth/store';
import { useTenantStore } from '@/lib/tenant/store';

import { json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import type { Screen } from '@/lib/test-utils/render';
import { fakeSchoolApi, refuse, signIn } from './support/fake-school-api';
import { backToFrench, DIRECTION, openFor, RETRY_IN_ARABIC } from './support/in-language';
import {
  buttonNames,
  close,
  open,
  pictures,
  press,
  readAgain,
  RENDER_TIMEOUT_MS,
  texts,
  type,
  typeMeanwhile,
  valueOf,
} from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const LOOK = '/api/admin/tenant/branding';
const LOGO = 'https://files.klasso.test/tenants/t1/logo/old.png';
const NEW_LOGO = 'https://files.klasso.test/tenants/t1/logo/new.png';
const PLACE = 'https://storage.test/tenants/t1/logo/new.png';
const STORED: TenantBrand = { ...DEFAULT_BRAND, primaryColor: '#0b7a75', logoUrl: LOGO };

const SAVED = "L'apparence de votre établissement est enregistrée.";
const NOT_SAVED = "L'apparence de votre établissement n'a pas changé.";

async function openSettings(routes: Parameters<typeof fakeSchoolApi>[0] = {}) {
  const calls = fakeSchoolApi({
    [`GET ${LOOK}`]: () => STORED,
    [`PATCH ${LOOK}`]: (_url, body) => ({ ...STORED, ...(body as object) }),
    ...routes,
  });
  await open(<ManageSettingsScreen />);
  return () => calls.filter(({ route }) => route === `PATCH ${LOOK}`).map(({ body }) => body);
}

/** What the whole app is painted with, and the login screen of this device. */
const painted = () => useTenantStore.getState().brand;
const said = () => texts().join(' | ');

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useAuthStore.getState().patchTenant({ brand: { ...STORED } });
});
afterEach(async () => {
  await close();
  useTenantStore.getState().clear();
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

describe('the colours of the school', () => {
  it('are applied to the whole app as soon as they are saved', async () => {
    const changes = await openSettings();
    expect(valueOf('Couleur principale')).toBe('#0b7a75');

    await type('Couleur principale', '#123456');
    expect(painted().primaryColor).toBe('#0b7a75');
    await press('Enregistrer');

    expect(changes()).toEqual([{ primaryColor: '#123456' }]);
    expect(painted()).toMatchObject({ primaryColor: '#123456', logoUrl: LOGO });
    expect(texts()).toContain(SAVED);

    await type('Couleur principale', '#654321');
    expect(texts()).not.toContain(SAVED);
  });

  it('are left as they were when they could not be saved, and what was typed stays', async () => {
    await openSettings({ [`PATCH ${LOOK}`]: () => refuse(500) });

    await type('Couleur principale', '#123456');
    await press('Enregistrer');

    expect(said()).toContain(`${NOT_SAVED} Le serveur ne répond pas correctement.`);
    expect(texts()).not.toContain(SAVED);
    expect(valueOf('Couleur principale')).toBe('#123456');
    expect(painted().primaryColor).toBe('#0b7a75');
  });

  it('leave in place the logo that a colleague changed meanwhile', async () => {
    let stored = STORED;
    const changes = await openSettings({ [`GET ${LOOK}`]: () => stored });
    stored = { ...STORED, logoUrl: NEW_LOGO };
    await readAgain();

    await type('Couleur principale', '#123456');
    await press('Enregistrer');

    expect(changes()).toEqual([{ primaryColor: '#123456' }]);
  });

  it('stay as they are typed while the others are being saved', async () => {
    const changes = await openSettings({
      [`PATCH ${LOOK}`]: (_url, body) => {
        if (changes().length === 1) typeMeanwhile('Couleur secondaire', '#654321');
        return { ...STORED, ...(body as object) };
      },
    });
    await type('Couleur principale', '#123456');
    await press('Enregistrer');

    expect(valueOf('Couleur secondaire')).toBe('#654321');
    expect(texts()).not.toContain(SAVED);
    await press('Enregistrer');
    expect(changes()[1]).toEqual({ secondaryColor: '#654321' });
  });

  it('are not sent when one of them is not a colour', async () => {
    const changes = await openSettings();

    await type('Couleur secondaire', 'rouge');
    await press('Enregistrer');

    expect(said()).toContain('par exemple #0B7A75');
    expect(changes()).toEqual([]);
  });

  it('cannot be changed while those in place are not known', async () => {
    let isDown = true;
    await openSettings({ [`GET ${LOOK}`]: () => (isDown ? refuse(500) : STORED) });
    expect(texts()).toContain("Impossible de charger l'apparence de votre établissement.");
    expect([...new Set(buttonNames())]).toEqual(['Réessayer']);

    isDown = false;
    await press('Réessayer');

    expect(valueOf('Couleur principale')).toBe('#0b7a75');
  });

  it('do not offer the colour that nothing is painted with', async () => {
    await openSettings();

    expect(said()).not.toMatch(/survol|white-label/i);
  });
});

describe('the logo of the school', () => {
  /** A browser where the person chooses this file. */
  function inBrowserWith(file: { type: string; size: number }) {
    jest.replaceProperty(Platform, 'OS', 'web');
    const chooser = {
      files: [file],
      onchange: null as (() => void) | null,
      click: () => chooser.onchange?.(),
    };
    Object.assign(globalThis, { document: { createElement: () => chooser } });
  }

  it('is sent from a browser, then applied with the rest', async () => {
    inBrowserWith({ type: 'image/png', size: 40_000 });
    const asked: unknown[] = [];
    const changes = await openSettings({
      [`POST ${LOOK}/upload-url`]: (_url, body) => {
        asked.push(body);
        return { uploadUrl: PLACE, finalUrl: NEW_LOGO, expiresIn: 300 };
      },
      'PUT /tenants/t1/logo/new.png': () => ({}),
    });

    await press('Changer le logo');

    expect(asked).toEqual([{ kind: 'logo', contentType: 'image/png', size: 40_000 }]);
    expect(pictures()).toEqual([NEW_LOGO]);
    expect(texts()).toContain("Logo envoyé. Enregistrez pour l'appliquer.");
    expect(painted().logoUrl).toBe(LOGO);

    await press('Enregistrer');

    expect(changes()).toEqual([{ logoUrl: NEW_LOGO }]);
    expect(painted().logoUrl).toBe(NEW_LOGO);
  });

  it('is not sent when it would be slow to load for everybody', async () => {
    inBrowserWith({ type: 'image/png', size: 2_048_000 });
    await openSettings();

    await press('Changer le logo');

    expect(said()).toContain('Choisissez une image de 500 Ko au plus : celle-ci en fait 2000.');
    expect(pictures()).toEqual([LOGO]);
  });

  it('says that it is not taken off when the school refuses', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    let isDown = true;
    const changes = await openSettings({
      [`PATCH ${LOOK}`]: () => (isDown ? refuse(500) : { ...STORED, logoUrl: null }),
    });

    await press('Retirer le logo');
    await press('Enregistrer');
    expect(said()).toContain(NOT_SAVED);
    expect(painted().logoUrl).toBe(LOGO);

    isDown = false;
    await press('Enregistrer');

    expect(changes()).toEqual([{ logoUrl: null }, { logoUrl: null }]);
    expect(painted().logoUrl).toBeNull();
    expect(pictures()).toEqual([]);
  });

  it('is changed from the web site when the app cannot open a file', async () => {
    await openSettings();

    expect(texts()).toContain('Le logo se change depuis le site web.');
    // « Bouton » is the one of the preview, which shows the colour and does nothing.
    expect([...new Set(buttonNames())]).toEqual(['Bouton', 'Enregistrer']);
  });
});

describe('the settings, for somebody who reads Arabic', () => {
  let screen: Screen;
  const LOOK_ROUTE = `GET ${LOOK}`;
  const openInArabic = async (answer = json(200, STORED)) => {
    screen = await openFor(
      { language: 'ar', user: DIRECTION, school: { slug: '2026' } },
      <ManageSettingsScreen />,
      { [LOOK_ROUTE]: () => answer, [`PATCH ${LOOK}`]: () => json(200, STORED) },
    );
  };

  afterEach(async () => {
    screen.unmount();
    await backToFrench();
  });

  it.each(['ios', 'web'] as const)('are all in Arabic (%s)', async (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    await openInArabic();

    await screen.type('اللون الرئيسي', '#123456');
    await screen.press('حفظ');

    expect(screen.texts()).toContain('حُفظ مظهر مؤسستك.');
    expect(latinWordsOn(screen)).toEqual([]);
  });

  it('say so in Arabic when they are not known', async () => {
    await openInArabic(json(400, {}));

    expect(screen.texts()).toContain(RETRY_IN_ARABIC);
    expect(latinWordsOn(screen)).toEqual([]);
  });
});
