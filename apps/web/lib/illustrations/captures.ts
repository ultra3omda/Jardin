import type { Locale } from '@/i18n';

/**
 * Real screens of Klasso, photographed in each language with the data of a demonstration school,
 * for the public site. Each one is shipped at two sizes in `public/captures/`. They show what the
 * application looks like today: photograph them again when these screens change.
 */

const PHONE = { ratio: 390 / 780, widths: [320, 640] } as const;
const COMPUTER = { ratio: 1280 / 800, widths: [800, 1600] } as const;

export const CAPTURES = {
  /** A teacher takes the roll call. */
  appel: PHONE,
  /** The day of a child in a nursery, for their parents. */
  journee: PHONE,
  /** A mother writes to the direction of the school. */
  messages: PHONE,
  /** The first screen of the direction. */
  tableau: COMPUTER,
} as const;

export type CaptureName = keyof typeof CAPTURES;

const FOLDER = '/captures';

export interface CaptureFiles {
  src: string;
  /** Both files, with their widths: the browser chooses. */
  srcSet: string;
  /** Width over height. */
  ratio: number;
}

export function captureFiles(name: CaptureName, locale: Locale): CaptureFiles {
  const { ratio, widths } = CAPTURES[name];
  const address = (width: number) => `${FOLDER}/${name}-${locale}-${width}.webp`;
  return {
    src: address(widths[0]),
    srcSet: widths.map((width) => `${address(width)} ${width}w`).join(', '),
    ratio,
  };
}
