import { describe, expect, it } from 'vitest';

import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

import { ApiError } from './api-error';
import { errorMessage } from './error-message';
import { apiOk } from './http';

/** What the screens receive when the API gives this answer. */
async function failure(status: number, body?: unknown): Promise<ApiError> {
  const answer = new Response(body === undefined ? null : JSON.stringify(body), { status });
  return apiOk(answer).then(
    () => expect.unreachable('the answer was accepted'),
    (error: ApiError) => error,
  );
}

describe('errorMessage', () => {
  it('explains a business code that the API sends without any text', async () => {
    const error = await failure(400, { code: 'NO_ACTIVE_CONTRACT' });

    expect(errorMessage(error)).toMatch(/ne couvre ce mois/);
  });

  it('speaks the language of the interface', async () => {
    const error = await failure(409, { code: 'EMAIL_ALREADY_USED' });

    expect(errorMessage(error, en.errors)).toBe('This email address is already in use.');
    expect(errorMessage(error, ar.errors)).toMatch(/البريد الإلكتروني/);
  });

  it('speaks to a nursery of its children, groups and educators', async () => {
    const say = async (status: number, body: object) =>
      errorMessage(await failure(status, body), fr.errors, 'fr', true);

    expect(await say(404, { code: 'CLASS_NOT_FOUND' })).toBe(
      "Ce groupe n'existe pas ou a été supprimé.",
    );
    expect(await say(409, { code: 'CLASS_NOT_EMPTY', studentCount: 3 })).toMatch(
      /^Enfants encore dans ce groupe : 3\./,
    );
    expect(await say(409, { code: 'EMAIL_ALREADY_USED' })).toBe(fr.errors.codes.EMAIL_ALREADY_USED);
  });

  it('gives codes with the same meaning the same sentence', async () => {
    const [taken, alreadyUsed] = await Promise.all([
      failure(409, { code: 'EMAIL_TAKEN', message: 'Cette adresse e-mail est déjà utilisée.' }),
      failure(409, { code: 'EMAIL_ALREADY_USED' }),
    ]);

    expect(errorMessage(taken)).toBe(errorMessage(alreadyUsed));
  });

  it('reads a code that the API sent as a message', async () => {
    const error = await failure(403, { statusCode: 403, message: 'TENANT_REQUIRED' });

    expect(error.code).toBe('TENANT_REQUIRED');
    expect(errorMessage(error)).toBe(fr.errors.codes.TENANT_REQUIRED);
  });

  it.each([
    ['SOME_THING_NOT_FOUND', 400, fr.errors.status['404']],
    ['SOME_THING_ALREADY_EXISTS', 400, fr.errors.codes.ALREADY_EXISTS],
  ])('understands the family of %s', async (code, status, sentence) => {
    expect(errorMessage(await failure(status, { code }))).toBe(sentence);
  });

  it('keeps the details that only the server knows', async () => {
    const message = 'Ce palier est limité à 50 élèves.';
    const error = await failure(400, { code: 'PLAN_STUDENT_LIMIT_EXCEEDED', message });

    expect(errorMessage(error)).toBe(message);
  });

  it('names who, what or when in the language of the interface', async () => {
    const error = await failure(409, {
      code: 'EMAIL_ALREADY_USED',
      message: 'Le texte du serveur, en français.',
      role: 'TEACHER',
    });

    expect(errorMessage(error)).toMatch(/un compte enseignant/);
    expect(errorMessage(error, en.errors, 'en')).toMatch(/a teacher account/);
    expect(errorMessage(error, ar.errors, 'ar')).toMatch(/حساب معلّم/);
  });

  it.each([
    [400, { message: ['title must be longer than or equal to 3 characters'] }, '400'],
    [400, { message: 'classId or level required' }, '400'],
    [403, { message: 'Requires one of roles: SCHOOL_ADMIN' }, '403'],
    [404, { message: 'Fee type not found' }, '404'],
    [429, { message: 'ThrottlerException: Too Many Requests' }, '429'],
    [500, { message: 'Internal server error' }, 'unavailable'],
    [502, { code: 'UPSTREAM_UNAVAILABLE', message: 'Not reachable' }, 'unavailable'],
    [418, undefined, 'default'],
  ] as const)('never shows the technical text of a %i', async (status, body, key) => {
    const sentence = key === 'default' ? fr.errors.generic : fr.errors.status[key];

    expect(errorMessage(await failure(status, body))).toBe(sentence);
  });

  it('recognises the finance refusals that have no code yet', async () => {
    const till = await failure(409, { message: 'A cash session is already open' });
    const fee = await failure(400, { message: 'Already invoiced' });

    expect(errorMessage(till)).toBe(fr.errors.codes.CASH_SESSION_ALREADY_OPEN);
    expect(errorMessage(fee)).toBe(fr.errors.codes.ALREADY_INVOICED);
  });

  it.each([fr, en, es, ar])('says that an instalment is already invoiced', async ({ errors }) => {
    const taken = await failure(409, { code: 'INSTALLMENT_ALREADY_INVOICED' });

    expect(errorMessage(taken, errors)).toBe(errors.codes.ALREADY_INVOICED);
  });

  it('stays general when the error does not come from the API', () => {
    expect(errorMessage(new TypeError('x is not a function'))).toBe(fr.errors.generic);
    expect(errorMessage(undefined)).toBe(fr.errors.generic);
  });

  it('is what screens already printing error.message show', async () => {
    const error = await failure(409, { code: 'PAYSLIP_PERIOD_EXISTS' });

    expect(error.message).toBe(errorMessage(error));
  });
});

describe('the errors catalogue', () => {
  type Texts = { [key: string]: string | Texts };
  const flatten = (texts: Texts, prefix = ''): [string, string][] =>
    Object.entries(texts).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[prefix + key, value] as [string, string]]
        : flatten(value, `${prefix}${key}.`),
    );
  const french = flatten(fr.errors);

  it.each([
    ['en', en.errors],
    ['es', es.errors],
    ['ar', ar.errors],
  ])('is complete in %s', (_, texts) => {
    const translated = new Map(flatten(texts));

    expect([...translated.keys()]).toEqual(french.map(([key]) => key));
    expect(french.filter(([key, value]) => translated.get(key) === value)).toEqual([]);
  });

  it('holds plain sentences, usable without a formatter', () => {
    const all = [fr, en, es, ar].flatMap(({ errors }) => flatten(errors));

    expect(all.filter(([, value]) => /[{}<>]|\s$|^\s|^$/.test(value))).toEqual([]);
  });
});
