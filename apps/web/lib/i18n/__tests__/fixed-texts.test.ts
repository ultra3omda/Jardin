/** Every text goes through the files of texts: one written in a page stays in French for everybody. */
import path from 'node:path';

import { expect, it } from 'vitest';

import { filesWithFixedTexts } from '../../../../../tools/i18n/fixed-texts';
import stillInFrench from './still-in-french.json';

const withFixedTexts = filesWithFixedTexts(
  path.resolve(__dirname, '../../..'),
  ['app', 'components', 'lib'],
  [
    // The French version is the one that binds.
    'app/[locale]/(legal)/legal',
    'components/legal',
    'lib/legal/content.ts',
    // For developers: a page says a refusal in its own words.
    'app/api',
    'lib/api/upstream.ts',
    // What the picture holds, the same in every language.
    'lib/seo/public-metadata.ts',
    // The vocabulary of schema.org, which only search engines read. Its texts are tested.
    'components/landing/structured-data.tsx',
    // The names of the browsers and of the systems.
    'lib/ui/device-name.ts',
    // The names of the languages, each in its own.
    'lib/i18n/languages.ts',
    'components/landing/language-switcher.tsx',
  ],
);

it('leaves no text in the code of a page that is translated', () => {
  const forgotten = withFixedTexts
    .filter(({ file }) => !stillInFrench.includes(file))
    .flatMap(({ file, texts }) => texts.map(({ line, text }) => `${file}:${line} ${text}`));

  expect(forgotten).toEqual([]);
});

it('keeps the list of the pages still in French up to date', () => {
  expect(stillInFrench).toEqual(withFixedTexts.map(({ file }) => file));
});
