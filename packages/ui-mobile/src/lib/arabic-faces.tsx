import { createContext, useContext } from 'react';
import {
  arabicTextVariants,
  hasArabic,
  textVariants,
  type TextVariant,
} from '../tokens/typography';

const ArabicFaces = createContext(false);

/**
 * Says that the app is in Arabic and that the files of its Arabic faces have arrived. Until then,
 * and in every other language, Arabic letters are left to the font of the phone.
 */
export const ArabicFacesProvider = ArabicFaces.Provider;

/** Whether a text in Arabic letters can be written with the faces of the design system. */
export function useArabicFaces(): boolean {
  return useContext(ArabicFaces);
}

/** What a field or a bar sets itself: the family, the size and the line of a role. */
export interface Face {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
}

/**
 * The face of what writes without `Text`: a field, the bar of a page. With the text when it is
 * known, as `Text` does: one without an Arabic letter keeps the Latin face. Without it (what
 * somebody is going to type), the Arabic face as soon as it is there: it draws Latin letters too.
 * It never asks the phone for a font of its own: where the Arabic faces are missing, the Latin
 * family stays and the phone replaces the letters it does not have, as it always did.
 */
export function faceFor(variant: TextVariant, hasArabicFaces: boolean, text?: string): Face {
  const isArabic = hasArabicFaces && (text === undefined || hasArabic(text));
  const { fontFamily, fontSize, lineHeight } = (isArabic ? arabicTextVariants : textVariants)[
    variant
  ];
  return { fontFamily, fontSize, lineHeight };
}

/** `faceFor` for a component, which follows the arrival of the Arabic faces. */
export function useFace(variant: TextVariant, text?: string): Face {
  return faceFor(variant, useArabicFaces(), text);
}
