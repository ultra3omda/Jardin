import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { NAMED_REFUSALS, refusalSentence } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { REFUSAL } from '../../hr/hr-refusals';

const SOURCES = join(__dirname, '../..');
const SENTENCES = join(__dirname, '../../../../../packages/shared/src/refusals/fr.json');

/** Written in French where the refusal is made: it names a number. */
const SAID_BY_THE_SERVER = ['PLAN_STUDENT_LIMIT_EXCEEDED'];
/** Requests that no screen makes. */
const FOR_DEVELOPERS = [
  'IMPORT_ENTITY_FORBIDDEN',
  'IMPORT_ENTITY_UNKNOWN',
  'PARENT_CAN_ONLY_LIST_OWN_RELATIONS',
  'PAYMENT_NOT_VERIFIED',
  'STUDENT_ID_OR_PARENT_USER_ID_REQUIRED',
  'UNKNOWN_DEMO_TENANT',
  'UNKNOWN_PERSONA',
];
const NOT_TRANSLATED = [...SAID_BY_THE_SERVER, ...FOR_DEVELOPERS];

/**
 * The code of a refusal, where it is thrown. The imports are left out: they write themselves in
 * the language of whoever sends the file (`imports/texts`).
 */
const CODE = /\b(?:code: |conflict\(\s*|refused\(\s*)['"]([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)['"]/g;

function sourcesIn(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourcesIn(path);
    return /(?<!\.spec)\.tsx?$/.test(entry.name) ? [readFileSync(path, 'utf8')] : [];
  });
}

const thrown = sourcesIn(SOURCES).flatMap((source) =>
  [...source.matchAll(CODE)].map(([, code]) => code!),
);
const codes = [...new Set([...thrown, ...Object.keys(REFUSAL)])].sort();
const sentences = JSON.parse(readFileSync(SENTENCES, 'utf8')) as Record<string, string>;
const isTranslated = (code: string): boolean =>
  NAMED_REFUSALS.some((named) => named === code) || refusalSentence(sentences, code) !== undefined;

describe('What the API refuses', () => {
  it('is found in the sources', () => {
    expect(codes).toEqual(expect.arrayContaining(['SLOT_IN_PAST', 'ROOM_ALREADY_USED']));
  });

  it('is said in the language of the reader: packages/shared/src/refusals', () => {
    expect(codes.filter((code) => !isTranslated(code))).toEqual(NOT_TRANSLATED.sort());
  });
});
