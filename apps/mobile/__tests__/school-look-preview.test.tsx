/** "Réglages": what the main colour of the school becomes, shown on real components before it is saved. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';
import { StyleSheet, type ViewStyle } from 'react-native';

import { statusColors } from '@klasso/ui-mobile';
import ManageSettingsScreen from '@/app/(app)/manage/settings';
import { json } from '@/lib/test-utils/fake-api';
import type { Screen } from '@/lib/test-utils/render';
import { backToFrench, DIRECTION, openFor } from './support/in-language';
import { RENDER_TIMEOUT_MS } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const LOOK = '/api/admin/tenant/branding';
const IN_PLACE = '#0b7a75';
const STORED: TenantBrand = { ...DEFAULT_BRAND, primaryColor: IN_PLACE };
const TOO_PALE =
  "Cette couleur est trop pâle pour être lue : les liens s'écriront dans cette teinte plus foncée.";

let screen: Screen;
let sent: unknown[];

beforeEach(async () => {
  sent = [];
  screen = await openFor({ language: 'fr', user: DIRECTION }, <ManageSettingsScreen />, {
    [`GET ${LOOK}`]: () => json(200, STORED),
    [`PATCH ${LOOK}`]: async ({ body }) => {
      sent.push(body);
      return json(200, { ...STORED, ...(body as object) });
    },
  });
});

afterEach(async () => {
  screen.unmount();
  await backToFrench();
});

const lookOf = (name: string): ViewStyle =>
  StyleSheet.flatten(screen.byRole('button', name).props.style as ViewStyle);

describe('the preview of the main colour', () => {
  it('paints a real button with the colour as it is typed, before anything is saved', async () => {
    expect(lookOf('Bouton').backgroundColor).toBe(IN_PLACE);

    await screen.type('Couleur principale', '#123456');

    expect(lookOf('Bouton').backgroundColor).toBe('#123456');
    expect(sent).toEqual([]);
  });

  it('keeps the colour in place while what is typed is not a colour yet', async () => {
    await screen.type('Couleur principale', '#12');

    expect(lookOf('Bouton').backgroundColor).toBe(IN_PLACE);
  });

  it('shows that a status keeps its own colour', async () => {
    await screen.type('Couleur principale', '#123456');

    const chip = screen.allByRole('text', 'Présent')[0];
    expect(StyleSheet.flatten(chip?.props.style as ViewStyle).backgroundColor).toBe(
      statusColors.positive.bg,
    );
    expect(screen.shows('Les couleurs des statuts ne changent pas.')).toBe(true);
  });

  it('says that a colour too pale to be read is darkened for the texts', async () => {
    expect(screen.shows(TOO_PALE)).toBe(false);

    await screen.type('Couleur principale', '#ffee88');

    expect(screen.shows(TOO_PALE)).toBe(true);
  });

  it('is read out as one picture, and its button cannot be reached', () => {
    expect(screen.allByRole('image', 'Aperçu de la couleur principale')).toHaveLength(1);
    expect(screen.byRole('button', 'Bouton').props.focusable).toBe(false);
  });
});

describe('the button that saves the look', () => {
  const isInactive = () => {
    const { accessibilityState } = screen.byRole('button', 'Enregistrer').props;
    return (accessibilityState as { disabled?: boolean } | undefined)?.disabled === true;
  };

  it('has nothing to send until something changed, and after it is saved', async () => {
    expect(isInactive()).toBe(true);

    await screen.type('Couleur principale', '#123456');
    expect(isInactive()).toBe(false);

    await screen.press('Enregistrer');
    expect(sent).toEqual([{ primaryColor: '#123456' }]);
    expect(isInactive()).toBe(true);
  });
});
