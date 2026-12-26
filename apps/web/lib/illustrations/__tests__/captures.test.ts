import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { locales } from '@/i18n';
import { captureFiles, CAPTURES, type CaptureName } from '@/lib/illustrations/captures';

const FOLDER = path.resolve(__dirname, '../../../public/captures');
const KILOBYTE = 1024;
/** The heaviest a file may be, by width: they are read on a phone, on a slow line. */
const HEAVIEST: Record<number, number> = { 320: 20, 640: 50, 800: 35, 1600: 90 };

const FILES = (Object.keys(CAPTURES) as CaptureName[]).flatMap((name) =>
  locales.flatMap((locale) =>
    CAPTURES[name].widths.map((width) => ({ file: `${name}-${locale}-${width}.webp`, width })),
  ),
);

describe('The screens shown on the public site', () => {
  it('are shipped in every language, at their two sizes, and nothing else is', () => {
    expect(readdirSync(FOLDER).sort()).toEqual(FILES.map(({ file }) => file).sort());
  });

  it('are light enough for a phone on a slow line', () => {
    const tooHeavy = FILES.filter(({ file, width }) => {
      const address = path.join(FOLDER, file);
      return existsSync(address) && statSync(address).size > HEAVIEST[width] * KILOBYTE;
    });

    expect(tooHeavy).toEqual([]);
  });

  it('are the ones of the language of the page', () => {
    expect(captureFiles('appel', 'ar')).toEqual({
      src: '/captures/appel-ar-320.webp',
      srcSet: '/captures/appel-ar-320.webp 320w, /captures/appel-ar-640.webp 640w',
      ratio: 0.5,
    });
  });
});
