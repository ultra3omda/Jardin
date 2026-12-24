import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { RESERVED_SLUGS, isReservedForKlasso } from './reserved-slugs';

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
    expect(servedNames.filter((name) => !isReservedForKlasso(name))).toEqual([]);
  });

  it('include what mail depends on', () => {
    for (const name of ['mail', 'smtp', 'mx', 'autodiscover', 'ns1']) {
      expect(RESERVED_SLUGS.has(name)).toBe(true);
    }
  });

  // Nothing is ever sent from a demo school: a real one would lose its mails without a word.
  it('include those of the public demos', () => {
    expect(isReservedForKlasso('demo-ecole')).toBe(true);
    expect(isReservedForKlasso('demo-les-jasmins')).toBe(true);
  });

  it.each(['ecole-les-oliviers', 'jasmins-demo', 'democratie'])('leave %s free', (name) => {
    expect(isReservedForKlasso(name)).toBe(false);
  });
});
