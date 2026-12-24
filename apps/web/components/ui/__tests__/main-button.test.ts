import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const WEB = resolve(__dirname, '../../..');
/** What somebody sees once they are signed in. */
const PAGES_OF_A_SCHOOL = ['app/[locale]/(app)', 'components'];

function sources(): string[] {
  return PAGES_OF_A_SCHOOL.flatMap((folder) =>
    readdirSync(join(WEB, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.tsx') && !file.includes('__tests__'))
      .map((file) => join(folder, file)),
  );
}

describe('the main button of a page', () => {
  it('has the colour of the school: the coral is for the public pages of Klasso', () => {
    const files = sources();
    expect(files.length).toBeGreaterThan(100);

    const coral = files.filter((file) =>
      /\bvariant=(?:"accent"|\{[^}]*'accent')/.test(readFileSync(join(WEB, file), 'utf8')),
    );

    expect(coral).toEqual([]);
  });
});
