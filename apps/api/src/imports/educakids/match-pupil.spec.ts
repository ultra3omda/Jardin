import { describe, expect, it } from 'vitest';

import { pupilMatcher } from './match-pupil';

const SAMI = { ekId: '101', name: 'Testfam Sami', level: '3 ans', className: 'Les Essais' };
const LINA = { ekId: '102', name: 'Ben Autrefam Lina', level: '4 ans', className: 'Les Tests' };
/** Two children of the same name, in two groups. */
const TWIN_A = { ekId: '201', name: 'Doublefam Adam', level: '3 ans', className: 'Les Essais' };
const TWIN_B = { ekId: '202', name: 'Doublefam Adam', level: '4 ans', className: 'Les Essais' };

const match = pupilMatcher([SAMI, LINA, TWIN_A, TWIN_B]);

describe('pupilMatcher', () => {
  it('finds the pupil of a payment, whose name is turned round', () => {
    expect(match({ name: 'SAMI  Testfam', level: '3 ans', className: 'les essais' })).toEqual({
      kind: 'found',
      ekId: '101',
      isOtherClass: false,
    });
  });

  it('finds a pupil who has changed class since they paid, and says so', () => {
    expect(match({ name: 'Lina Ben Autrefam', level: '3 ans', className: 'Les Essais' })).toEqual({
      kind: 'found',
      ekId: '102',
      isOtherClass: true,
    });
  });

  it('does without the class when the payment has none', () => {
    expect(match({ name: 'Lina Ben Autrefam', level: '', className: '' })).toEqual({
      kind: 'found',
      ekId: '102',
      isOtherClass: false,
    });
  });

  it('tells two pupils of the same name apart by the level of their class', () => {
    expect(match({ name: 'Adam Doublefam', level: '4 ans', className: 'Les Essais' })).toEqual({
      kind: 'found',
      ekId: '202',
      isOtherClass: false,
    });
  });

  it('does not choose between two pupils of the same name', () => {
    const several = { kind: 'several', ekIds: ['201', '202'] };

    expect(match({ name: 'Adam Doublefam', level: '', className: 'Les Essais' })).toEqual(several);
    expect(match({ name: 'Adam Doublefam', level: '5 ans', className: 'Ailleurs' })).toEqual(
      several,
    );
  });

  it('knows when nobody has this name', () => {
    expect(match({ name: 'Inconnu Fantome', level: '3 ans', className: 'Les Essais' })).toEqual({
      kind: 'unknown',
    });
    expect(match({ name: '', level: '', className: '' })).toEqual({ kind: 'unknown' });
  });
});
