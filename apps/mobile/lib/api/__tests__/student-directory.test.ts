/**
 * Search of the pupils list. The names of a Tunisian school come with accents,
 * in Arabic, and people type them in either order.
 */

import { searchStudents, type StudentDirectoryEntry } from '../student-directory';

const pupil = (firstName: string, lastName: string): StudentDirectoryEntry => ({
  id: `${firstName}-${lastName}`,
  firstName,
  lastName,
  classId: null,
  className: null,
  photoUrl: null,
});

const SCHOOL = [
  pupil('Élyès', 'Ben Salem'),
  pupil('Salma', 'Trabelsi'),
  pupil('أَحمد', 'الزواري'),
  pupil('Ali', 'Zouari'),
];

const found = (typed: string) => searchStudents(SCHOOL, typed).map((s) => s.id);

describe('searchStudents', () => {
  it('returns everybody, in the same order, until something is typed', () => {
    expect(searchStudents(SCHOOL, '')).toEqual(SCHOOL);
    expect(searchStudents(SCHOOL, '  ')).toEqual(SCHOOL);
  });

  it.each([
    ['without the accents', 'elyes', 'Élyès-Ben Salem'],
    ['with accents the record does not have', 'zoùari', 'Ali-Zouari'],
    ['first name first', 'ali zouari', 'Ali-Zouari'],
    ['last name first', 'ZOUARI Ali', 'Ali-Zouari'],
    ['from pieces of words', 'ely sal', 'Élyès-Ben Salem'],
    ['in Arabic, without the vowel marks', 'احمد', 'أَحمد-الزواري'],
  ])('finds a pupil typed %s', (_how, typed, expected) => {
    expect(found(typed)).toEqual([expected]);
  });

  it('needs every typed word', () => {
    expect(found('ali trabelsi')).toEqual([]);
  });
});
