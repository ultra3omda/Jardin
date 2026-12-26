/**
 * The files of the Arabic faces are fetched when the app is in Arabic, and only then. While they
 * are on their way, or when they do not come, the phone writes Arabic with its own font.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadAsync } from 'expo-font';
import { StyleSheet, type TextStyle } from 'react-native';

import { ArabicFacesProvider, Text, arabicFonts } from '@klasso/ui-mobile';
import { ARABIC_FONT_FILES, useArabicFonts } from '@/lib/arabic-fonts';
import { setAppLanguage } from '@/lib/i18n';
import { render, type Screen } from '@/lib/test-utils/render';

jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-font', () => ({ loadAsync: jest.fn() }));

const fetchFiles = jest.mocked(loadAsync);

/** What the files do once asked for: nothing until the test says so. */
let arrive: () => void;
let fail: (error: Error) => void;

beforeEach(() => {
  fetchFiles.mockReset();
  fetchFiles.mockImplementation(
    () =>
      new Promise<void>((resolve, reject) => {
        arrive = resolve;
        fail = reject;
      }),
  );
});

afterEach(async () => {
  jest.restoreAllMocks();
  await setAppLanguage('fr');
});

const ARABIC_WORD = 'دفتر';

/** The frame of the app, without what its first page waits for (`launch-fonts.test.tsx`). */
function Page() {
  return (
    <ArabicFacesProvider value={useArabicFonts().areThere}>
      <Text>{ARABIC_WORD}</Text>
      <Text>Cahier</Text>
    </ArabicFacesProvider>
  );
}

const openPage = () => render(<Page />);

const styleOf = (screen: Screen, text: string): TextStyle => {
  const [line] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children.includes(text),
  );
  return StyleSheet.flatten<TextStyle>(line!.props.style as TextStyle);
};

/** As the phone writes it today: no family, the weight of the role, taller lines. */
const BY_THE_PHONE = { fontWeight: '400', fontSize: 16, lineHeight: 30 };
const BY_ITS_FACE = { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 16, lineHeight: 30 };

async function switchTo(screen: Screen, language: 'fr' | 'en' | 'es' | 'ar') {
  await screen.run(async () => {
    await setAppLanguage(language);
  });
}

describe('in French, English or Spanish', () => {
  it.each(['fr', 'en', 'es'] as const)('asks for no Arabic file in « %s »', async (language) => {
    await setAppLanguage(language);

    const screen = await openPage();

    expect(fetchFiles).not.toHaveBeenCalled();
    expect(styleOf(screen, ARABIC_WORD).fontFamily).toBeUndefined();
    expect(styleOf(screen, ARABIC_WORD)).toMatchObject(BY_THE_PHONE);
  });
});

describe('an app that starts in Arabic', () => {
  beforeEach(() => setAppLanguage('ar'));

  it('asks for the four files at once, under the names the texts write with', async () => {
    await openPage();

    expect(fetchFiles).toHaveBeenCalledTimes(1);
    expect(fetchFiles).toHaveBeenCalledWith(ARABIC_FONT_FILES);
  });

  it('shows the text with the font of the phone while they are on their way', async () => {
    const screen = await openPage();

    expect(screen.shows(ARABIC_WORD)).toBe(true);
    expect(styleOf(screen, ARABIC_WORD).fontFamily).toBeUndefined();
    expect(styleOf(screen, ARABIC_WORD)).toMatchObject(BY_THE_PHONE);
  });

  it('switches to the Arabic face when they arrive, and leaves the Latin text alone', async () => {
    const screen = await openPage();

    await screen.run(() => arrive());

    expect(styleOf(screen, ARABIC_WORD)).toMatchObject(BY_ITS_FACE);
    expect(styleOf(screen, ARABIC_WORD).fontWeight).toBeUndefined();
    expect(styleOf(screen, 'Cahier').fontFamily).toBe('PublicSans-Regular');
  });

  it('keeps the font of the phone when they do not come, and says so to who maintains', async () => {
    const said = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const screen = await openPage();

    await screen.run(() => fail(new Error('offline')));

    expect(screen.shows(ARABIC_WORD)).toBe(true);
    expect(styleOf(screen, ARABIC_WORD).fontFamily).toBeUndefined();
    expect(styleOf(screen, ARABIC_WORD)).toMatchObject(BY_THE_PHONE);
    expect(said).toHaveBeenCalledWith('[klasso] arabic fonts (Error: offline)');
  });

  it('does not ask again in the same visit for files that did not come', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const screen = await openPage();
    await screen.run(() => fail(new Error('offline')));

    await switchTo(screen, 'fr');
    await switchTo(screen, 'ar');

    expect(fetchFiles).toHaveBeenCalledTimes(1);
    expect(styleOf(screen, ARABIC_WORD).fontFamily).toBeUndefined();
  });
});

describe('somebody who changes the language', () => {
  it('gets the files when choosing Arabic, on the sign-in page or in the profile', async () => {
    const screen = await openPage();
    expect(fetchFiles).not.toHaveBeenCalled();

    await switchTo(screen, 'ar');

    expect(fetchFiles).toHaveBeenCalledTimes(1);
    expect(styleOf(screen, ARABIC_WORD).fontFamily).toBeUndefined();

    await screen.run(() => arrive());

    expect(styleOf(screen, ARABIC_WORD)).toMatchObject(BY_ITS_FACE);
  });

  it('gets the font of the phone back for Arabic letters when leaving Arabic', async () => {
    await setAppLanguage('ar');
    const screen = await openPage();
    await screen.run(() => arrive());

    await switchTo(screen, 'fr');

    expect(styleOf(screen, ARABIC_WORD).fontFamily).toBeUndefined();
    expect(styleOf(screen, ARABIC_WORD)).toMatchObject(BY_THE_PHONE);
  });

  it('finds the Arabic faces at once when coming back to Arabic, without a second fetch', async () => {
    await setAppLanguage('ar');
    const screen = await openPage();
    await screen.run(() => arrive());
    await switchTo(screen, 'fr');

    await switchTo(screen, 'ar');

    expect(fetchFiles).toHaveBeenCalledTimes(1);
    expect(styleOf(screen, ARABIC_WORD)).toMatchObject(BY_ITS_FACE);
  });

  it('is not given faces that arrive after Arabic was left', async () => {
    await setAppLanguage('ar');
    const screen = await openPage();
    await switchTo(screen, 'fr');

    await screen.run(() => arrive());

    expect(styleOf(screen, ARABIC_WORD).fontFamily).toBeUndefined();
  });
});

describe('the files', () => {
  it('are one per face a role writes with, and no other', () => {
    expect(Object.keys(ARABIC_FONT_FILES).sort()).toEqual(Object.values(arabicFonts).sort());
    expect(Object.values(ARABIC_FONT_FILES).every((file) => file != null)).toBe(true);
  });

  it('are each taken from the folder of their weight: the index of a package brings every weight', () => {
    const source = readFileSync(join(__dirname, '../../../lib/arabic-fonts.ts'), 'utf8');
    const taken = [...source.matchAll(/from '(@expo-google-fonts\/[^']+)'/g)].map(
      ([, from]) => from,
    );

    expect(taken.sort()).toEqual([
      '@expo-google-fonts/ibm-plex-sans-arabic/400Regular',
      '@expo-google-fonts/ibm-plex-sans-arabic/500Medium',
      '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold',
      '@expo-google-fonts/markazi-text/600SemiBold',
    ]);
  });

  it('are not among those every language waits for', () => {
    const layout = readFileSync(join(__dirname, '../../../app/_layout.tsx'), 'utf8');

    expect(layout).not.toMatch(/expo-google-fonts|IBMPlex|Markazi/);
  });
});
