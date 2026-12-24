import { afterEach, describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import type { TenantType, UserRole } from '@/lib/auth/types';

import { headingOf } from '../heading';
import { wordsFor } from './words';

const titleFor = (
  role: UserRole,
  school: TenantType,
  children?: string[],
  locale: Locale = 'fr',
): string =>
  headingOf(
    { role, firstName: 'Salma' },
    school,
    children?.map((firstName) => ({ firstName })),
    wordsFor(school, locale).t,
  );

afterEach(closeSchool);

describe('The title of the first screen', () => {
  it('names the page for the direction, and greets the others', () => {
    expect(titleFor('SCHOOL_ADMIN', 'PRIMARY_SCHOOL')).toBe('Tableau de bord');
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

  it('is built the way each language greets', () => {
    expect(titleFor('TEACHER', 'PRIMARY_SCHOOL', undefined, 'en')).toBe('Hello, Salma.');
    expect(titleFor('TEACHER', 'PRIMARY_SCHOOL', undefined, 'es')).toBe('Hola, Salma.');
    expect(titleFor('TEACHER', 'PRIMARY_SCHOOL', undefined, 'ar')).toBe('مرحبًا، Salma');
    expect(titleFor('PARENT', 'KINDERGARTEN', ['Aziz'], 'ar')).toBe('Aziz اليوم');
  });
});
