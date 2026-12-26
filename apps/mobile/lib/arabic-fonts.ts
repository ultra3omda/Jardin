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
 * Whether Arabic letters can be written with their faces: the app is in Arabic and the files have
 * arrived. They are asked for once, when the app starts in Arabic or when somebody chooses it; a
 * file that did not come is not asked for again before the app is opened again. Nothing waits for
 * them: until they are there, the phone writes Arabic with its own font.
 */
export function useArabicFonts(): boolean {
  const { i18n } = useTranslation();
  const isArabic = i18n.language === ARABIC;
  const wereAsked = useRef(false);
  const [areThere, setThere] = useState(false);

  useEffect(() => {
    if (!isArabic || wereAsked.current) return;
    wereAsked.current = true;
    void fetchArabicFonts().then(setThere);
  }, [isArabic]);

  return isArabic && areThere;
}
