/**
 * The files of the Arabic faces (MASTER.md § 5), fetched when the app is in Arabic and only then:
 * somebody who reads French, English or Spanish never waits for them, nor pays for them on a
 * mobile network. Each weight comes from its own folder: the index of a package brings them all.
 */
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { MarkaziText_600SemiBold } from '@expo-google-fonts/markazi-text/600SemiBold';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import { arabicFonts } from '@klasso/ui-mobile';

import { fetchFonts } from './fetch-fonts';
import { reportError } from './log';

/** One file per face a role writes with, under the name the texts ask for. */
export const ARABIC_FONT_FILES = {
  [arabicFonts.display]: MarkaziText_600SemiBold,
  [arabicFonts.body]: IBMPlexSansArabic_400Regular,
  [arabicFonts.bodyMedium]: IBMPlexSansArabic_500Medium,
  [arabicFonts.bodySemibold]: IBMPlexSansArabic_600SemiBold,
};

/** The language these faces are for. */
const ARABIC = 'ar';

/** The longest a phone keeps the picture of the launch for files that take milliseconds to load. */
export const FONT_WAIT_LIMIT_MS = 1000;

/** Says whether the files came. A file that does not come is no reason to stop the app. */
async function fetchArabicFonts(): Promise<boolean> {
  try {
    await fetchFonts(ARABIC_FONT_FILES);
    return true;
  } catch (error) {
    reportError('arabic fonts', error);
    return false;
  }
}

/**
 * Calls back when a file that did not come may come now: the app is on the screen again, or the
 * browser says that the network has returned (a phone has no such event).
 */
function onReturn(callback: () => void): () => void {
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') callback();
  });
  if (Platform.OS !== 'web') return () => subscription.remove();
  globalThis.addEventListener('online', callback);
  return () => {
    subscription.remove();
    globalThis.removeEventListener('online', callback);
  };
}

/** Where the Arabic faces are, for the frame of the app. */
export interface ArabicFonts {
  /** Arabic letters can be written with them: the app is in Arabic and the files have arrived. */
  areThere: boolean;
  /** The first page has to wait for them. Once this is false, it stays so. */
  areAwaited: boolean;
}

/**
 * Fetches the Arabic faces when the app starts in Arabic, along with the Latin ones, or when
 * somebody chooses it. When they did not come, they are asked for once more each time the app is in
 * Arabic again or comes back to the screen, or the network of a browser returns; never twice at once.
 *
 * A phone has the files inside the app: when it starts in Arabic, its first page waits for them,
 * so that nobody sees the texts change face and size at each launch. It opens without them when
 * they fail, or when nothing has answered after a moment. A browser fetches them from the network:
 * its page never waits, and leaves Arabic to the font of the phone until they are there.
 */
export function useArabicFonts(): ArabicFonts {
  const { i18n } = useTranslation();
  const isArabic = i18n.language === ARABIC;
  const areOnTheirWay = useRef(false);
  const [areThere, setThere] = useState(false);
  // The language is known before the first drawing: `lib/i18n` reads it while the app loads.
  const [areAwaited, setAwaited] = useState(isArabic && Platform.OS !== 'web');

  useEffect(() => {
    if (!isArabic || areThere) return;
    const ask = async () => {
      if (areOnTheirWay.current) return;
      areOnTheirWay.current = true;
      const haveCome = await fetchArabicFonts();
      areOnTheirWay.current = false;
      setThere(haveCome);
      setAwaited(false);
    };
    void ask();
    return onReturn(() => void ask());
  }, [isArabic, areThere]);

  useEffect(() => {
    if (!areAwaited) return;
    const limit = setTimeout(() => setAwaited(false), FONT_WAIT_LIMIT_MS);
    return () => clearTimeout(limit);
  }, [areAwaited]);

  return { areThere: isArabic && areThere, areAwaited };
}
