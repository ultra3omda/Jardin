import { describe, expect, it } from 'vitest';

import { ImportRefusal } from './import-refusal';
import { readOptions } from './options';

const SCHOOL = ['--slug', 'ecole-essai', '--name', 'École Essai'];

/** The sentence of the refusal, or a failure of the test when there is none. */
function refusalOf(args: string[]): string {
  try {
    readOptions(args);
  } catch (error) {
    if (error instanceof ImportRefusal) return error.message;
    throw error;
  }
  throw new Error('no refusal');
}

describe('readOptions', () => {
  it('only checks the export unless told to write', () => {
    expect(readOptions(SCHOOL)).toEqual({
      slug: 'ecole-essai',
      name: 'École Essai',
      schoolYear: null,
      defaultSex: null,
      accepted: new Map(),
      apply: false,
      dataDir: null,
    });
    expect(readOptions([...SCHOOL, '--apply']).apply).toBe(true);
  });

  it('reads every option', () => {
    expect(
      readOptions([
        ...SCHOOL,
        ...['--school-year', '2026-2027', '--default-sex', 'M', '--data', '/tmp/export'],
        ...['--accept', 'unmatched-payments:39, empty-groups:1'],
      ]),
    ).toMatchObject({
      schoolYear: '2026-2027',
      defaultSex: 'M',
      dataDir: '/tmp/export',
      accepted: new Map([
        ['unmatched-payments', 39],
        ['empty-groups', 1],
      ]),
    });
  });

  it('takes an empty value for an option left out, as a form sends it', () => {
    expect(
      readOptions([...SCHOOL, '--school-year', '', '--default-sex', '', '--accept', '']),
    ).toMatchObject({ schoolYear: null, defaultSex: null, accepted: new Map() });
  });

  it.each([
    [[], '--slug'],
    [['--slug', 'ecole-essai'], '--name'],
    [['--slug', '  ', '--name', 'École Essai'], '--slug'],
    [['--slug', 'École Essai', '--name', 'École Essai'], '--slug'],
  ])('refuses to run without knowing the school (%j)', (args, option) => {
    expect(refusalOf(args)).toContain(option);
  });

  it.each(['2026', '2026-2028', '2026/2027', '26-27', 'cette année'])(
    'refuses %s as a school year',
    (year) => {
      expect(refusalOf([...SCHOOL, '--school-year', year])).toContain('AAAA-AAAA');
    },
  );

  it.each(['garçon', 'X', 'f'])('refuses %s as a sex', (sex) => {
    expect(refusalOf([...SCHOOL, '--default-sex', sex])).toContain('M ou F');
  });

  it.each(['unmatched-payments', 'everything:3', 'unmatched-payments:-1', 'unmatched-payments:x'])(
    'refuses to accept « %s »',
    (accepted) => {
      expect(refusalOf([...SCHOOL, '--accept', accepted])).toContain('--accept');
    },
  );

  it('refuses the options of the former import, and anything it does not know', () => {
    const typed = 'Sami Testfam';

    expect(refusalOf(['--ensure-tenant', typed])).not.toContain(typed);
    expect(refusalOf([...SCHOOL, typed])).not.toContain(typed);
    expect(refusalOf([...SCHOOL, '--dry-run'])).toContain('Usage');
  });
});
