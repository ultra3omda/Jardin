/** Every text goes through the files of texts: one written in a screen stays in French for everybody. */
import path from 'node:path';

import { filesWithFixedTexts } from '../../../../../tools/i18n/fixed-texts';
import list from './still-in-french.json';

/** Typed by hand: an empty file says nothing of what it lists. */
const stillInFrench: readonly string[] = list;

const withFixedTexts = filesWithFixedTexts(
  path.resolve(__dirname, '../../..'),
  ['app', 'components', 'lib', '../../packages/ui-mobile/src'],
  // The names of the languages, each in its own; and the words that the app replaces by its own.
  ['lib/i18n/index.ts', '../../packages/ui-mobile/src/texts.tsx'],
);

it('leaves no text in the code of a screen that is translated', () => {
  const forgotten = withFixedTexts
    .filter(({ file }) => !stillInFrench.includes(file))
    .flatMap(({ file, texts }) => texts.map(({ line, text }) => `${file}:${line} ${text}`));

  expect(forgotten).toEqual([]);
});

it('keeps the list of the screens still in French up to date', () => {
  expect(stillInFrench).toEqual(withFixedTexts.map(({ file }) => file));
});
