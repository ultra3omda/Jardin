import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { fileRef, GAPS, groupRef, isGapCode, NOTES, pupilRef } from './remarks';

const GUIDE = join(__dirname, '../../../../../docs/educakids/import.md');

describe('the codes of the report', () => {
  it('are all explained in the guide, and only them', () => {
    const [, tables = ''] = readFileSync(GUIDE, 'utf8').split('## Lire le rapport');
    const rows = tables.split('\n').filter((line) => line.startsWith('| `'));
    const explained = rows.flatMap((row) => row.split('|')[1]?.match(/[a-z-]+/g) ?? []);

    expect(explained.sort()).toEqual([...Object.keys(GAPS), ...Object.keys(NOTES)].sort());
  });

  it('can be accepted only when they stop the import', () => {
    expect(isGapCode('unmatched-payments')).toBe(true);
    expect(isGapCode('time-zone')).toBe(false);
    expect(isGapCode('toString')).toBe(false);
  });
});

describe('what the report calls somebody', () => {
  it('is a number, whatever EducaKids gives', () => {
    expect(pupilRef('101')).toBe('élève#101');
    expect(fileRef({ ekId: '101', id: 'abc' })).toBe('élève#101');
    expect(fileRef({ ekId: null, id: 'abc' })).toBe('fiche abc');
    expect(groupRef('710')).toBe('groupe#710');
    expect(groupRef('Les Essais')).toBe('groupe sans numéro');
  });
});
