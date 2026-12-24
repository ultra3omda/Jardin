/** A nursery has children, groups and educators, where a school has pupils, classes and teachers. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import refusals from '@ecole-saas/shared/refusals/fr.json';

import { refusalText } from '@/lib/api/refusal-text';
import { useAuthStore } from '@/lib/auth/store';
import type { TenantType } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { SCHOOL, TEACHER } from '@/lib/test-utils/sessions';
import ar from '../locales/ar';
import en from '../locales/en';
import es from '../locales/es';
import fr from '../locales/fr';

type Texts = { [key: string]: string | Texts };

const OF_A_SCHOOL = /(?<!\p{L})(élèves?|classes?|enseignante?s?)(?!\p{L})/iu;

/** The screens that a nursery does not have. */
const FOR_SCHOOLS_ONLY = /^(marks|evaluations|homework|reportCards|pedagogy|subjects|discipline)\./;

/** Read before the school is known, or beside a tool that a nursery is not offered. */
const LEFT_AS_THEY_ARE = ['auth.demo.teacher-primary', 'manage.entries.marks.text'];

const VARIABLE = /\{\{\w+\}\}/g;

/** `students.title` → its text, for every text. */
function flat(texts: Texts, prefix = ''): Record<string, string> {
  return Object.entries(texts).reduce<Record<string, string>>(
    (all, [key, value]) =>
      typeof value === 'string'
        ? { ...all, [`${prefix}${key}`]: value }
        : { ...all, ...flat(value, `${prefix}${key}.`) },
    {},
  );
}

function openSchool(type: TenantType): void {
  useAuthStore
    .getState()
    .setSession({ accessToken: 'token', user: TEACHER, tenant: { ...SCHOOL, type } });
}

const LANGUAGES = { fr, en, es, ar };
const { nursery: inNursery, ...inSchool } = fr;

afterEach(async () => {
  useAuthStore.getState().clear();
  await i18n.changeLanguage('fr');
});

describe('the words of a nursery', () => {
  it('are there for every text that speaks of pupils, classes or teachers', () => {
    const said = flat(inNursery);

    const forgotten = Object.entries(flat(inSchool))
      .filter(([key, text]) => OF_A_SCHOOL.test(text) && !(key in said))
      .map(([key]) => key)
      .filter((key) => !FOR_SCHOOLS_ONLY.test(key));

    expect(forgotten).toEqual(LEFT_AS_THEY_ARE);
  });

  it('never are those of a school', () => {
    expect(Object.values(flat(inNursery)).filter((text) => OF_A_SCHOOL.test(text))).toEqual([]);
  });

  it.each(['fr', 'en', 'es', 'ar'] as const)(
    'replace a text that exists, with what it names, in %s',
    (language) => {
      const { nursery, ...school } = LANGUAGES[language];
      const usual = flat(school);

      const lost = Object.entries(flat(nursery)).filter(
        ([key, text]) =>
          usual[key]?.match(VARIABLE)?.sort().join() !== text.match(VARIABLE)?.sort().join(),
      );

      expect(lost).toEqual([]);
      expect(Object.keys(flat(nursery)).filter((key) => !(key in usual))).toEqual([]);
    },
  );

  it('are read as soon as the school of the session is a nursery, and only then', () => {
    openSchool('PRIMARY_SCHOOL');
    expect(i18n.t('students.title')).toBe('Élèves');

    openSchool('KINDERGARTEN');
    expect(i18n.t('students.title')).toBe('Enfants');
    expect(i18n.t('students.count', { count: 3 })).toBe('3 enfants');

    openSchool('MIXED');
    expect(i18n.t('students.title')).toBe('Élèves');

    openSchool('KINDERGARTEN');
    useAuthStore.getState().clear();
    expect(i18n.t('students.title')).toBe('Élèves');
  });

  it('are those of the refusals too', () => {
    const say = (code: string, rest = {}) => refusalText(409, code, { code, ...rest });
    openSchool('PRIMARY_SCHOOL');
    expect(say('CLASS_NOT_FOUND')).toBe("Cette classe n'existe pas ou a été supprimée.");

    openSchool('KINDERGARTEN');
    expect(say('CLASS_NOT_FOUND')).toBe("Ce groupe n'existe pas ou a été supprimé.");
    expect(say('CLASS_NOT_EMPTY', { studentCount: 3 })).toMatch(/^Enfants encore dans ce groupe/);
    expect(say('IMPORT_BUSY')).toBe(refusals.IMPORT_BUSY);
  });

  it('leave the other texts as they are', () => {
    openSchool('KINDERGARTEN');

    expect(i18n.t('common.save')).toBe('Enregistrer');
    expect(i18n.t('students.archived')).toBe('Archivés');
  });

  it('are those of the language of the reader', async () => {
    openSchool('KINDERGARTEN');
    await i18n.changeLanguage('ar');

    expect(i18n.t('students.count', { count: 3 })).toBe('3 أطفال');
    expect(i18n.t('classes.title')).toBe('مجموعاتي');
  });
});
