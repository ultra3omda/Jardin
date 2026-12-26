import type { ReactNode } from 'react';

import { ArabicFacesProvider } from '@klasso/ui-mobile';
import { useArabicFonts } from '@/lib/arabic-fonts';

/**
 * Tells the texts when they can write Arabic letters with the faces of the design system: once
 * the app is in Arabic and their files are there. The page is drawn without waiting for them.
 */
export function ArabicFaces({ children }: { children: ReactNode }) {
  return <ArabicFacesProvider value={useArabicFonts()}>{children}</ArabicFacesProvider>;
}
