/** The French texts once the application has started: `app/_layout.tsx` loads `typeset`. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import i18n, { speakAsIn } from '..';
import '../typeset';

const LAYOUT = join(__dirname, '../../../app/_layout.tsx');

afterEach(async () => {
  speakAsIn(undefined);
  await i18n.changeLanguage('fr');
});

it('keeps a sign of French punctuation on the line of its word', async () => {
  await i18n.changeLanguage('fr');

  expect(i18n.t('auth.forgotPassword')).toBe('Mot de passe oublié\u00a0?');
});

it('does the same in the words of a nursery', async () => {
  await i18n.changeLanguage('fr');
  speakAsIn('KINDERGARTEN');

  const texts = Object.values(i18n.getResourceBundle('fr', 'nursery') as object).flatMap((part) =>
    Object.values(part as object).filter((text): text is string => typeof text === 'string'),
  );
  expect(texts.length).toBeGreaterThan(20);
  expect(texts.filter((text) => / [:;?!»]|« /.test(text))).toEqual([]);
});

it('leaves the other languages as they are written', async () => {
  await i18n.changeLanguage('es');

  expect(i18n.t('auth.forgotPassword')).toBe('¿Has olvidado tu contraseña?');
});

it('is loaded by the application before its first screen', () => {
  expect(readFileSync(LAYOUT, 'utf8')).toMatch(
    /import '..\/lib\/i18n';[^\n]*\nimport '..\/lib\/i18n\/typeset';/,
  );
});
