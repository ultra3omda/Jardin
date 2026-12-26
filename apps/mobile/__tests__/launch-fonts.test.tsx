/**
 * What the first page waits for. The Latin faces, everywhere. The Arabic ones only on a phone that
 * starts in Arabic, where they are inside the app: a browser, which fetches them from the network,
 * opens the page without them. Nothing about them can keep the picture of the launch on the screen.
 */
import { loadAsync, useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { Text, useFace } from '@klasso/ui-mobile';
import RootLayout from '@/app/_layout';
import { FONT_WAIT_LIMIT_MS } from '@/lib/arabic-fonts';
import { setAppLanguage } from '@/lib/i18n';
import { closeBrowserWindow, openBrowserWindow } from '@/lib/test-utils/browser-events';
import { fontFiles, holdFontFiles } from '@/lib/test-utils/font-files';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';

jest.mock('../global.css', () => ({}));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-font', () => ({ loadAsync: jest.fn(), useFonts: jest.fn() }));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({
  ...jest.requireActual('@/lib/test-utils/expo-router-mock'),
  Stack: () => <MockFirstPage />,
}));

const ARABIC_WORD = 'دفتر';
/** The families the first page was written with, from its first drawing on. */
let drawnWith: string[] = [];

function MockFirstPage() {
  drawnWith.push(useFace('body', ARABIC_WORD).fontFamily);
  return <Text>{ARABIC_WORD}</Text>;
}

const useLatinFonts = jest.mocked(useFonts);
const fetchFiles = jest.mocked(loadAsync);
const PHONES = ['ios', 'android'] as const;
const EVERYWHERE = [...PHONES, 'web'] as const;

let takeAwayThePictureOfThePage: jest.Mock;

const LATIN_ON_THEIR_WAY: ReturnType<typeof useFonts> = [false, null];
const LATIN_THERE: ReturnType<typeof useFonts> = [true, null];

function startOn(system: (typeof EVERYWHERE)[number]) {
  jest.replaceProperty(Platform, 'OS', system);
}

/** The picture of the launch is gone, whichever way this system takes it away. */
const hasOpened = () =>
  jest.mocked(SplashScreen.hideAsync).mock.calls.length > 0 ||
  takeAwayThePictureOfThePage.mock.calls.length > 0;

const familyOn = (screen: Screen): string | undefined => {
  const [line] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children.includes(ARABIC_WORD),
  );
  return StyleSheet.flatten<TextStyle>(line!.props.style as TextStyle).fontFamily;
};

beforeEach(() => {
  useFakeClock();
  drawnWith = [];
  takeAwayThePictureOfThePage = jest.fn();
  Object.defineProperty(globalThis, 'document', {
    value: { getElementById: () => ({ remove: takeAwayThePictureOfThePage }), documentElement: {} },
    configurable: true,
  });
  useLatinFonts.mockReset().mockReturnValue(LATIN_THERE);
  holdFontFiles();
  openBrowserWindow();
  jest.mocked(SplashScreen.hideAsync).mockClear();
});

afterEach(async () => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  await setAppLanguage('fr');
  Reflect.deleteProperty(globalThis, 'document');
  closeBrowserWindow();
});

describe.each(['fr', 'en', 'es'] as const)('an app that starts in « %s »', (language) => {
  beforeEach(async () => {
    await setAppLanguage(language);
  });

  it.each(EVERYWHERE)('opens with the Latin faces, and asks for no other (%s)', async (system) => {
    startOn(system);

    const screen = await render(<RootLayout />);

    expect(screen.shows(ARABIC_WORD)).toBe(true);
    expect(hasOpened()).toBe(true);
    expect(fetchFiles).not.toHaveBeenCalled();
  });
});

describe('an app that starts in Arabic', () => {
  beforeEach(async () => {
    await setAppLanguage('ar');
  });

  it.each(EVERYWHERE)(
    'asks for the Arabic files along with the Latin ones (%s)',
    async (system) => {
      startOn(system);
      useLatinFonts.mockReturnValue(LATIN_ON_THEIR_WAY);

      const screen = await render(<RootLayout />);

      expect(fetchFiles).toHaveBeenCalledTimes(1);
      expect(screen.shows(ARABIC_WORD)).toBe(false);
      expect(hasOpened()).toBe(false);
    },
  );

  it('opens in a browser without waiting for them', async () => {
    startOn('web');

    const screen = await render(<RootLayout />);

    expect(screen.shows(ARABIC_WORD)).toBe(true);
    expect(hasOpened()).toBe(true);
    expect(familyOn(screen)).toBeUndefined();
  });

  describe.each(PHONES)('on a phone (%s)', (system) => {
    beforeEach(() => startOn(system));

    it('waits for them, and draws its first page with them at once', async () => {
      const screen = await render(<RootLayout />);
      expect(screen.shows(ARABIC_WORD)).toBe(false);
      expect(hasOpened()).toBe(false);

      await screen.run(() => fontFiles.arrive());

      expect(hasOpened()).toBe(true);
      expect(familyOn(screen)).toBe('IBMPlexSansArabic-Regular');
      expect(new Set(drawnWith)).toEqual(new Set(['IBMPlexSansArabic-Regular']));
    });

    it('still waits for the Latin faces when they are there first', async () => {
      useLatinFonts.mockReturnValue(LATIN_ON_THEIR_WAY);
      const screen = await render(<RootLayout />);

      await screen.run(() => fontFiles.arrive());

      expect(screen.shows(ARABIC_WORD)).toBe(false);
      expect(hasOpened()).toBe(false);
    });

    it('opens with the font of the phone when they do not come', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const screen = await render(<RootLayout />);

      await screen.run(() => fontFiles.fail(new Error('no such asset')));

      expect(hasOpened()).toBe(true);
      expect(familyOn(screen)).toBeUndefined();
    });

    it('opens when both the Latin and the Arabic faces fail', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      useLatinFonts.mockReturnValue([false, new Error('no such asset')]);
      const screen = await render(<RootLayout />);

      await screen.run(() => fontFiles.fail(new Error('no such asset')));

      expect(screen.shows(ARABIC_WORD)).toBe(true);
      expect(hasOpened()).toBe(true);
    });

    it('opens after a moment when nothing answers, and takes them if they come later', async () => {
      const screen = await render(<RootLayout />);
      await screen.wait(FONT_WAIT_LIMIT_MS / 2);
      expect(hasOpened()).toBe(false);

      await screen.wait(FONT_WAIT_LIMIT_MS / 2);
      expect(hasOpened()).toBe(true);
      expect(familyOn(screen)).toBeUndefined();

      await screen.run(() => fontFiles.arrive());
      expect(familyOn(screen)).toBe('IBMPlexSansArabic-Regular');
    });
  });
});

describe('somebody who chooses Arabic once the app is open', () => {
  it.each(EVERYWHERE)('keeps the page while the files are on their way (%s)', async (system) => {
    startOn(system);
    const screen = await render(<RootLayout />);

    await screen.run(async () => {
      await setAppLanguage('ar');
    });

    expect(fetchFiles).toHaveBeenCalledTimes(1);
    expect(screen.shows(ARABIC_WORD)).toBe(true);
  });
});
