import { afterEach, describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import type { TenantType, UserRole } from '@/lib/auth/types';

import { headingOf } from '../heading';
import type { PartOfDay } from '../part-of-day';
import { wordsFor } from './words';

const titleFor = (
  role: UserRole,
  school: TenantType,
  children?: string[],
  locale: Locale = 'fr',
  partOfDay: PartOfDay = 'morning',
): string =>
  headingOf(
    { role, firstName: 'Salma' },
    school,
    children?.map((firstName) => ({ firstName })),
    wordsFor(school, locale).t,
    partOfDay,
  );

afterEach(closeSchool);

describe('The title of the first screen', () => {
  it('greets the person by their first name', () => {
    expect(titleFor('SCHOOL_ADMIN', 'PRIMARY_SCHOOL')).toBe('Bonjour, Salma.');
    expect(titleFor('TEACHER', 'PRIMARY_SCHOOL')).toBe('Bonjour, Salma.');
    expect(titleFor('STAFF', 'KINDERGARTEN')).toBe('Bonjour, Salma.');
    expect(titleFor('PARENT', 'PRIMARY_SCHOOL', ['Aziz'])).toBe('Bonjour, Salma.');
  });

  it('tells a parent of a nursery whose day it is', () => {
    expect(titleFor('PARENT', 'KINDERGARTEN')).toBe("Aujourd'hui");
    expect(titleFor('PARENT', 'KINDERGARTEN', ['Aziz'])).toBe("Aziz aujourd'hui");
    expect(titleFor('PARENT', 'KINDERGARTEN', ['Aziz', 'Lina'])).toBe("Vos enfants aujourd'hui");
    expect(titleFor('PARENT', 'KINDERGARTEN', [])).toBe('Bonjour, Salma.');
  });

  it('follows the hour of the school, in the words of each language', () => {
    const at = (locale: Locale, partOfDay: PartOfDay) =>
      titleFor('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', undefined, locale, partOfDay);
    expect(at('fr', 'afternoon')).toBe('Bonjour, Salma.');
    expect(at('fr', 'evening')).toBe('Bonsoir, Salma.');
    expect(at('en', 'evening')).toBe('Good evening, Salma.');
    expect(at('es', 'afternoon')).toBe('Buenas tardes, Salma.');
    expect(at('ar', 'evening')).toBe('مساء الخير، Salma');
  });

  it('is built the way each language greets', () => {
    expect(titleFor('TEACHER', 'PRIMARY_SCHOOL', undefined, 'en')).toBe('Good morning, Salma.');
    expect(titleFor('TEACHER', 'PRIMARY_SCHOOL', undefined, 'es')).toBe('Buenos días, Salma.');
    expect(titleFor('TEACHER', 'PRIMARY_SCHOOL', undefined, 'ar')).toBe('صباح الخير، Salma');
    expect(titleFor('PARENT', 'KINDERGARTEN', ['Aziz'], 'ar')).toBe('Aziz اليوم');
  });
});
