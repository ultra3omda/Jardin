/** Every text goes through the files of texts: one written in a screen stays in French for everybody. */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { fixedTextsOf } from '../../../../../tools/i18n/fixed-texts';
import stillInFrench from './still-in-french.json';

const APP = path.resolve(__dirname, '../../..');
const SHARED_COMPONENTS = path.resolve(APP, '../../packages/ui-mobile/src');
const NOT_SHOWN = /(__tests__|test-utils|[\\/]locales[\\/]|\.d\.ts$)/;
/** The names of the languages, each in its own; and the words that the app replaces by its own. */
const ALLOWED = ['lib/i18n/index.ts', '../../packages/ui-mobile/src/texts.tsx'];

const sourcesOf = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !NOT_SHOWN.test(file))
    .map((file) => path.relative(APP, path.join(folder, file)).split(path.sep).join('/'));

const withFixedTexts = ['app', 'components', 'lib']
  .flatMap((folder) => sourcesOf(path.join(APP, folder)))
  .concat(sourcesOf(SHARED_COMPONENTS))
  .filter((file) => !ALLOWED.includes(file))
  .map((file) => ({
    file,
    texts: fixedTextsOf(file, readFileSync(path.join(APP, file), 'utf8')),
  }))
  .filter(({ texts }) => texts.length > 0)
  .sort((a, b) => a.file.localeCompare(b.file, 'en'));

it('leaves no text in the code of a screen that is translated', () => {
  const forgotten = withFixedTexts
    .filter(({ file }) => !stillInFrench.includes(file))
    .flatMap(({ file, texts }) => texts.map(({ line, text }) => `${file}:${line} ${text}`));

  expect(forgotten).toEqual([]);
});

it('keeps the list of the screens still in French up to date', () => {
  expect(stillInFrench).toEqual(withFixedTexts.map(({ file }) => file));
});
