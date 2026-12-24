import { describe, expect, it } from 'vitest';

import { refusalCode, refusalSentence } from './refusals';
import ar from './refusals/ar.json';
import en from './refusals/en.json';
import es from './refusals/es.json';
import fr from './refusals/fr.json';
import nurseryAr from './refusals/nursery/ar.json';
import nurseryEn from './refusals/nursery/en.json';
import nurseryEs from './refusals/nursery/es.json';
import nurseryFr from './refusals/nursery/fr.json';

const french = Object.entries(fr);

const OF_A_SCHOOL = /(?<!\p{L})(élèves?|classes?|enseignante?s?)(?!\p{L})/iu;
/** Refusals of the marks and of the homework, which a nursery does not have. */
const FOR_SCHOOLS_ONLY = [
  'HOMEWORK_ALREADY_TRACKED',
  'NO_GRADES_IN_PERIOD',
  'PERIOD_YEAR_MISMATCH',
];

describe('the sentences of the refusals', () => {
  it.each([
    ['en', en],
    ['es', es],
    ['ar', ar],
  ])('are all there in %s, in its own words', (_, texts: Record<string, string>) => {
    expect(Object.keys(texts)).toEqual(Object.keys(fr));
    expect(french.filter(([code, sentence]) => texts[code] === sentence)).toEqual([]);
  });

  it('are plain sentences, which any screen can show as they are', () => {
    const all = [fr, en, es, ar].flatMap((texts) => Object.entries(texts));

    expect(all.filter(([, sentence]) => /[{}<>]|\s$|^\s|^$/.test(sentence))).toEqual([]);
    expect(all.filter(([, sentence]) => !/[.؟?]$/.test(sentence))).toEqual([]);
  });
});

describe('the sentences of a nursery', () => {
  it('are there for every refusal that speaks of pupils, classes or teachers', () => {
    const forgotten = french
      .filter(([code, sentence]) => OF_A_SCHOOL.test(sentence) && !(code in nurseryFr))
      .map(([code]) => code);

    expect(forgotten.sort()).toEqual(FOR_SCHOOLS_ONLY);
    expect(Object.values(nurseryFr).filter((sentence) => OF_A_SCHOOL.test(sentence))).toEqual([]);
  });

  it.each([
    ['fr', nurseryFr, fr],
    ['en', nurseryEn, en],
    ['es', nurseryEs, es],
    ['ar', nurseryAr, ar],
  ])('say in %s what a school is told, in other words', (_, nursery, school) => {
    const said: Record<string, string> = school;

    expect(Object.keys(nursery)).toEqual(Object.keys(nurseryFr));
    expect(
      Object.entries(nursery).filter(
        ([code, sentence]) => !said[code] || said[code] === sentence || !/[.؟?]$/.test(sentence),
      ),
    ).toEqual([]);
  });
});

describe('refusalSentence', () => {
  it('reads the sentence of a code', () => {
    expect(refusalSentence(en, 'EMAIL_ALREADY_USED')).toBe(en.EMAIL_ALREADY_USED);
  });

  it.each([
    ['EMAIL_TAKEN', 'EMAIL_ALREADY_USED'],
    ['SECURITY_INCIDENT_NOT_FOUND', 'INCIDENT_NOT_FOUND'],
    ['USER_NOT_FOUND', 'ACCOUNT_NOT_FOUND'],
  ] as const)('says of %s what it says of %s', (code, same) => {
    expect(refusalSentence(fr, code)).toBe(fr[same]);
  });

  it('says nothing of a code without a sentence, whatever its name', () => {
    expect(refusalSentence(fr, 'CLASS_NOT_EMPTY')).toBeUndefined();
    expect(refusalSentence(fr, 'constructor')).toBeUndefined();
  });
});

describe('refusalCode', () => {
  it.each([
    ['in its place', { code: 'SLOT_IN_PAST', message: 'Trop tard.' }, 'SLOT_IN_PAST'],
    ['sent as a message', { statusCode: 403, message: 'TENANT_REQUIRED' }, 'TENANT_REQUIRED'],
    ['behind a text without code', { message: 'Already invoiced' }, 'ALREADY_INVOICED'],
  ])('finds the code %s', (_, body, code) => {
    expect(refusalCode(body)).toBe(code);
  });

  it.each([null, 'text', {}, { message: ['title must be a string'] }, { message: 'Not found' }])(
    'finds none in %j',
    (body) => {
      expect(refusalCode(body)).toBeUndefined();
    },
  );
});
