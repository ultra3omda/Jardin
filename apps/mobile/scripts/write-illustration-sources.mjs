// Writes components/ui/illustration-sources.ts from the pictures of assets/illustrations.
//   node apps/mobile/scripts/write-illustration-sources.mjs
// Run it after design-system/klasso/assets/build-illustrations.mjs has added or removed a picture:
// a test (components/ui/__tests__/illustration.test.tsx) fails until the two agree.
import { readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');

/** One name per picture: Metro picks `@2x` and `@3x` by itself. */
const names = readdirSync(join(APP, 'assets', 'illustrations'))
  .filter((file) => file.endsWith('.webp') && !file.includes('@'))
  .map((file) => file.slice(0, -'.webp'.length))
  .sort();

const lines = names.map(
  (name) => `  '${name}': require('../../assets/illustrations/${name}.webp'),`,
);

const source = `/**
 * The pictures of the app, by name. Written by scripts/write-illustration-sources.mjs: do not
 * edit by hand. Each \`require\` is written out in full, which is how Metro finds a picture.
 */
import type { ImageSourcePropType } from 'react-native';

export const ILLUSTRATION_SOURCES = {
${lines.join('\n')}
} as const satisfies Record<string, ImageSourcePropType>;

export type IllustrationName = keyof typeof ILLUSTRATION_SOURCES;
`;

writeFileSync(join(APP, 'components', 'ui', 'illustration-sources.ts'), source);
console.log(`${names.length} pictures`);
