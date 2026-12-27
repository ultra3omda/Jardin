/** The first steps: three films shown once, the first time the app is opened on a phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-video', () => jest.requireActual('@/lib/test-utils/expo-video-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import { semantic } from '@klasso/ui-mobile';
import { AccessibilityInfo } from 'react-native';

import WelcomeScreen from '@/app/(auth)/welcome';
import { wasWelcomeSeen } from '@/lib/auth/secure-storage';
import i18n from '@/lib/i18n';
import { FILMS } from '@/lib/illustrations';
import { iconsIn } from '@/lib/test-utils/drawings';
import { router } from '@/lib/test-utils/expo-router-mock';
import { forgetPlayers, players } from '@/lib/test-utils/expo-video-mock';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { resetSecureStore } from '@/lib/test-utils/memory-secure-store';
import { render } from '@/lib/test-utils/render';

const LOGIN_PAGE = '/(auth)/login';
const PAUSE = "Mettre l'animation en pause";
const RESUME = "Relancer l'animation";
const lastPlayer = () => players[players.length - 1];

beforeEach(() => {
  resetSecureStore();
  forgetPlayers();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await i18n.changeLanguage('fr');
});

it('tells the day of a child first, in a film that plays by itself without sound', async () => {
  const screen = await render(<WelcomeScreen />);

  expect(screen.shows('La journée, racontée')).toBe(true);
  expect(lastPlayer()).toMatchObject({
    source: FILMS['accueil-journee'].film,
    muted: true,
    loop: true,
    playing: true,
  });
});

it('goes through the three films, then opens the login and is not shown again', async () => {
  const screen = await render(<WelcomeScreen />);

  await screen.press('Suivant');
  expect(screen.shows("L'école et les familles se parlent")).toBe(true);
  expect(lastPlayer().source).toBe(FILMS['accueil-messages'].film);

  await screen.press('Suivant');
  expect(screen.shows('Des comptes clairs')).toBe(true);
  // The stamp comes down once: a film that tells an action does not repeat it for ever.
  expect(lastPlayer()).toMatchObject({ source: FILMS['accueil-factures'].film, loop: false });
  expect(router.replace).not.toHaveBeenCalled();

  await screen.press('Commencer');
  expect(router.replace).toHaveBeenCalledWith(LOGIN_PAGE);
  expect(await wasWelcomeSeen()).toBe(true);
});

it('lets somebody in a hurry skip them, for good', async () => {
  const screen = await render(<WelcomeScreen />);

  await screen.press('Passer');

  expect(router.replace).toHaveBeenCalledWith(LOGIN_PAGE);
  expect(await wasWelcomeSeen()).toBe(true);
});

it('says where the person is among the films, and leads to any of them', async () => {
  const screen = await render(<WelcomeScreen />);
  expect(screen.byRole('button', 'Étape 1 sur 3').props.accessibilityState).toMatchObject({
    selected: true,
  });

  await screen.press('Étape 3 sur 3');

  expect(screen.shows('Des comptes clairs')).toBe(true);
  expect(screen.allByRole('button', 'Passer')).toHaveLength(0);
});

it('lets anybody stop a film and start it again', async () => {
  const screen = await render(<WelcomeScreen />);

  await screen.press("Mettre l'animation en pause");
  expect(lastPlayer().playing).toBe(false);

  await screen.press("Relancer l'animation");
  expect(lastPlayer().playing).toBe(true);
});

it('draws on a film what a press does to it: a sign filled with white, over a moving picture', async () => {
  const screen = await render(<WelcomeScreen />);
  const sign = () => iconsIn(screen.byRole('button', lastPlayer().playing ? PAUSE : RESUME));

  expect(sign()).toEqual([
    expect.objectContaining({
      name: 'pause',
      size: 18,
      color: semantic.card,
      fill: semantic.card,
    }),
  ]);

  await screen.press(PAUSE);

  expect(sign()).toEqual([
    expect.objectContaining({
      name: 'play',
      size: 18,
      color: semantic.card,
      fill: semantic.card,
    }),
  ]);
});

it('starts a film that played once again from its first frame', async () => {
  const screen = await render(<WelcomeScreen />);
  await screen.press('Étape 3 sur 3');
  const film = lastPlayer();
  await screen.run(() => {
    film.currentTime = film.duration;
    film.pause();
  });

  await screen.press("Relancer l'animation");

  expect(film.replay).toHaveBeenCalledTimes(1);
});

it('moves nothing by itself for somebody who asked their phone for less movement', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

  const screen = await render(<WelcomeScreen />);

  expect(lastPlayer().playing).toBe(false);
  expect(screen.allByRole('button', "Relancer l'animation")).toHaveLength(1);
});

it('is read in Arabic from the first word to the last', async () => {
  await i18n.changeLanguage('ar');

  const screen = await render(<WelcomeScreen />);

  expect(screen.shows('يوم الطفل كما كان')).toBe(true);
  expect(latinWordsOn(screen)).toEqual([]);
});
