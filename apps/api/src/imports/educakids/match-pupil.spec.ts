import { describe, expect, it } from 'vitest';

import { type PupilCandidate, pupilMatcher } from './match-pupil';

const pupil = (ekId: string, name: string, level: string, className: string): PupilCandidate => ({
  ...{ ref: `élève#${ekId}`, pupilId: `pupil-${ekId}` },
  ...{ name, level, className },
  isSpare: false,
});

const SAMI = pupil('101', 'Testfam Sami', '3 ans', 'Les Essais');
const LINA = pupil('102', 'Ben Autrefam Lina', '4 ans', 'Les Tests');
/** Two children of the same name, in two groups. */
const TWIN_A = pupil('201', 'Doublefam Adam', '3 ans', 'Les Essais');
const TWIN_B = pupil('202', 'Doublefam Adam', '4 ans', 'Les Essais');

const match = pupilMatcher([SAMI, LINA, TWIN_A, TWIN_B]);

describe('pupilMatcher', () => {
  it('finds the pupil of a payment, whose name is turned round', () => {
    expect(match({ name: 'SAMI  Testfam', level: '3 ans', className: 'les essais' })).toEqual({
      kind: 'found',
      pupil: SAMI,
      isOtherClass: false,
    });
  });

  it('finds a pupil who has changed class since they paid, and says so', () => {
    expect(match({ name: 'Lina Ben Autrefam', level: '3 ans', className: 'Les Essais' })).toEqual({
      kind: 'found',
      pupil: LINA,
      isOtherClass: true,
    });
  });

  it('does without the class when the payment has none', () => {
    expect(match({ name: 'Lina Ben Autrefam', level: '', className: '' })).toEqual({
      kind: 'found',
      pupil: LINA,
      isOtherClass: false,
    });
  });

  it('tells two pupils of the same name apart by the level of their class', () => {
    expect(match({ name: 'Adam Doublefam', level: '4 ans', className: 'Les Essais' })).toEqual({
      kind: 'found',
      pupil: TWIN_B,
      isOtherClass: false,
    });
  });

  it('does not choose between two pupils of the same name', () => {
    const several = { kind: 'several', pupils: [TWIN_A, TWIN_B] };

    expect(match({ name: 'Adam Doublefam', level: '', className: 'Les Essais' })).toEqual(several);
    expect(match({ name: 'Adam Doublefam', level: '5 ans', className: 'Ailleurs' })).toEqual(
      several,
    );
  });

  it('does not say that a child who left has changed class: theirs is not known', () => {
    const former = pupil('301', 'Partifam Nour', '', '');
    const payment = { name: 'Nour Partifam', level: '3 ans', className: 'Les Essais' };

    expect(pupilMatcher([former])(payment)).toEqual({
      kind: 'found',
      pupil: former,
      isOtherClass: false,
    });
  });

  it('counts a file closed by the school only when nobody else has the name', () => {
    const closed = { ...pupil('401', 'Testfam Sami', '', ''), isSpare: true };
    const payment = { name: 'Sami Testfam', level: '5 ans', className: 'Les Grands' };

    expect(pupilMatcher([closed, SAMI])(payment)).toMatchObject({ pupil: SAMI });
    expect(pupilMatcher([closed, LINA])(payment)).toMatchObject({ pupil: closed });
  });

  it('knows when nobody has this name', () => {
    expect(match({ name: 'Inconnu Fantome', level: '3 ans', className: 'Les Essais' })).toEqual({
      kind: 'unknown',
    });
    expect(match({ name: '', level: '', className: '' })).toEqual({ kind: 'unknown' });
  });
});
