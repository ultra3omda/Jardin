import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/api-error';
import { errorMessage, type ErrorTexts } from '@/lib/api/error-message';
import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

/** What the server refuses on the screens of pupils and classes, always in the same words. */
const REFUSALS: [status: number, code: string][] = [
  [404, 'CLASS_NOT_FOUND'],
  [409, 'CLASS_YEAR_LOCKED'],
  [403, 'STUDENT_ARCHIVE_FORBIDDEN'],
  [503, 'IMPORT_BUSY'],
  [400, 'NOTHING_TO_PROMOTE'],
  [400, 'SAME_SCHOOL_YEAR'],
  [400, 'TARGET_CLASS_NOT_FOUND'],
  [404, 'PROMOTION_NOT_FOUND'],
  [409, 'PROMOTION_ALREADY_UNDONE'],
  [409, 'PROMOTION_NOT_TRACED'],
  [404, 'SLOT_NOT_FOUND'],
  [404, 'ASSIGNMENT_NOT_FOUND'],
  [404, 'TEACHER_NOT_FOUND'],
  [403, 'STUDENT_NOT_OWNED_BY_PARENT'],
  [404, 'PARENT_USER_NOT_FOUND'],
  [404, 'PARENT_RELATION_NOT_FOUND'],
];
const SERVER_TEXT = 'Le texte du serveur, en français.';

const say = (texts: ErrorTexts, status: number, code: string) =>
  errorMessage(new ApiError(status, 'x', code, { code, message: SERVER_TEXT }), texts);

describe.each([
  ['French', fr.errors],
  ['English', en.errors],
  ['Arabic', ar.errors],
  ['Spanish', es.errors],
])('Refusals of the pupil and class screens in %s', (_language, texts) => {
  it.each(REFUSALS)('%i %s is said in its own words', (status, code) => {
    const general = [texts.generic, ...Object.values(texts.status), SERVER_TEXT];

    expect(general).not.toContain(say(texts, status, code));
  });

  it('keeps the words of the server when they name a class or a number', () => {
    expect(say(texts, 409, 'CLASS_NOT_EMPTY')).toBe(SERVER_TEXT);
    expect(say(texts, 409, 'TEACHER_ALREADY_TEACHING')).toBe(SERVER_TEXT);
  });

  it.each([
    [400, 'FILE_REQUIRED'],
    [400, 'EMPTY_FILE'],
    [400, 'IMPORT_FILE_UNREADABLE'],
    [400, 'IMPORT_COLUMNS_MISSING'],
    [403, 'DEMO_SCHOOL_LIMIT'],
    [413, 'CSV_TOO_LARGE'],
  ])(
    'leaves %i %s to the server, which speaks of the file in the language of its reader',
    (status, code) => {
      expect(say(texts, status, code)).toBe(SERVER_TEXT);
    },
  );
});
