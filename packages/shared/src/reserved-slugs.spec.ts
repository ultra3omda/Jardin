import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { RESERVED_SLUGS } from './reserved-slugs';

/** Names of the sites that the server answers for: `app` for app.klasso.tn. */
const servedNames = [
  ...new Set(
    readFileSync(join(__dirname, '../../../deploy/caddy/klasso.caddy'), 'utf8').match(
      /[a-z0-9-]+(?=\.klasso\.tn)/g,
    ),
  ),
];

describe('names a school cannot take', () => {
  it('include every site of Klasso itself', () => {
    expect(servedNames.length).toBeGreaterThan(5);
    expect(servedNames.filter((name) => !RESERVED_SLUGS.has(name))).toEqual([]);
  });

  it('include what mail depends on', () => {
    for (const name of ['mail', 'smtp', 'mx', 'autodiscover', 'ns1']) {
      expect(RESERVED_SLUGS.has(name)).toBe(true);
    }
  });

  it('leave the names of schools free', () => {
    expect(RESERVED_SLUGS.has('ecole-les-oliviers')).toBe(false);
  });
});
