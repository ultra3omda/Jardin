/**
 * The app opened in a browser is a single script, and Safari refuses all of it for one regular
 * expression that looks behind, up to iOS 16.3. An iPhone that stopped at iOS 15 would stay on
 * the logo.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../../..');
const PARTS = [
  'apps/mobile/app',
  'apps/mobile/components',
  'apps/mobile/lib',
  'packages/shared/src',
  'packages/ui-mobile/src',
];

const sources = PARTS.flatMap((part) =>
  readdirSync(join(ROOT, part), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/__tests__|test-utils|\.(spec|test)\./.test(file))
    .map((file) => join(part, file).replace(/\\/g, '/')),
);

const readsBehind = (code: string) => /\(\?<[=!]/.test(code);

it('looks at every part of the app', () => {
  expect(PARTS.filter((part) => !sources.some((file) => file.startsWith(part)))).toEqual([]);
});

it('holds nothing that an older iPhone cannot read', () => {
  expect(sources.filter((file) => readsBehind(readFileSync(join(ROOT, file), 'utf8')))).toEqual([]);
});
