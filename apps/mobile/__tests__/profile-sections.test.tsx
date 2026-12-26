/** The profile as a page: its parts in order, and the weight of what its buttons do. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import { StyleSheet, type ViewStyle } from 'react-native';

import { semantic, statusColors } from '@klasso/ui-mobile';
import ProfileScreen from '@/app/(app)/profile';
import { endSession, openSession } from '@/lib/auth/session';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

let screen: Screen;

beforeEach(async () => {
  await openSession(sessionOf(PARENT, 'current'));
  screen = await render(
    <WithQueries>
      <ProfileScreen />
    </WithQueries>,
  );
});

afterEach(() => endSession(null));

const lookOf = (name: string): ViewStyle =>
  StyleSheet.flatten(screen.byRole('button', name).props.style as ViewStyle);
const namesOf = (role: string) =>
  screen
    .allByRole(role)
    .map(({ props, children }) => props.accessibilityLabel ?? children.join(''));

describe('the profile', () => {
  it('goes from who the person is to what cannot be undone, each part under its title', () => {
    expect(namesOf('header')).toEqual([
      'Amel Trabelsi',
      'Informations du compte',
      'Établissement',
      'Langue',
      'Sécurité',
      'Zone sensible',
    ]);
  });

  it('writes the role in full under the name, with the school', () => {
    const texts = screen.texts();

    expect(texts.slice(0, 3)).toEqual(['Amel Trabelsi', 'Parent', 'École Les Jasmins']);
  });

  it('ends with the way out, after the end of the account', () => {
    const pressed = screen
      .texts()
      .filter((text) =>
        ['Changer le mot de passe', 'Supprimer mon compte', 'Se déconnecter'].includes(text),
      );
    expect(pressed).toEqual(['Changer le mot de passe', 'Supprimer mon compte', 'Se déconnecter']);
  });

  it('outlines in red what deletes the account, and fills no button', () => {
    const deleting = lookOf('Supprimer mon compte');
    expect(deleting.backgroundColor).toBe(semantic.card);
    expect(deleting.borderColor).toBe(statusColors.negative.fg);
    // Closed at once, and the direction can reopen it: nothing here says that it is for ever.
    expect(screen.shows('Votre compte est fermé aussitôt')).toBe(true);
    expect(screen.shows('seule la direction de votre établissement le peut')).toBe(true);
    expect(screen.shows('définitif')).toBe(false);

    expect(lookOf('Se déconnecter').backgroundColor).toBe(semantic.card);
    expect(lookOf('Changer le mot de passe').backgroundColor).toBe(semantic.card);
  });

  it('offers the four languages, the one of the app chosen', () => {
    const languages = screen.allByRole('radio');

    expect(languages.map(({ props }) => props.accessibilityLabel)).toEqual([
      'Français',
      'English',
      'Español',
      'العربية',
    ]);
    const isChosen = ({ props }: (typeof languages)[number]) =>
      (props.accessibilityState as { checked?: boolean } | undefined)?.checked;
    expect(languages.map(isChosen)).toEqual([true, false, false, false]);
  });
});
