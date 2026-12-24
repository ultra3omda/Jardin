import { DEFAULT_LOCALE, type Locale, SUPPORTED_LOCALES } from '@ecole-saas/shared';

import { ar } from './ar';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import type {
  ColumnTexts,
  ImportTexts,
  InThisSchool,
  ListId,
  TextsOfALanguage,
} from './import-texts';

export type { ColumnTexts, ImportTexts, ListId, RefusalTexts } from './import-texts';

const TEXTS: Record<Locale, TextsOfALanguage> = { fr, en, ar, es };

const inASchool: InThisSchool = (school) => school;
const inAKindergarten: InThisSchool = (_school, kindergarten) => kindergarten;

/** Titles that people type, and those of the older models. */
const ALSO_CALLED: Record<string, readonly string[]> = {
  firstName: ['Prénoms', 'Given name', 'Nombres', 'الاسم الأول'],
  lastName: ['Nom de famille', 'Surname', 'Family name', 'Apellido', 'اسم العائلة'],
  email: ['Mail', 'Adresse e-mail', 'Email address', 'Correo'],
  dateOfBirth: ['Naissance', 'Né le', 'Birth date', 'تاريخ الميلاد'],
  sex: ['Genre', 'Gender', 'Género'],
  classroom: ['Groupe', 'Section', 'Group', 'Grupo', 'المجموعة', 'الفصل'],
  parentEmail: [
    'Email du parent',
    'E-mail des parents',
    'Adresse e-mail du parent',
    "Parent's email",
    'Correo del padre o la madre',
    'البريد الإلكتروني للوليّ',
  ],
  relationType: ['Lien de parenté'],
  city: ['City'],
  siblingsCount: ['Frères/sœurs', 'Siblings', 'Hermanos'],
  direction: ['Sens'],
  vehiclePlate: ['Plaque'],
};

/** What is said of a file in the language of its reader, with the words of their school. */
export const importTexts = (locale: Locale = DEFAULT_LOCALE, isKindergarten = false): ImportTexts =>
  TEXTS[locale](isKindergarten ? inAKindergarten : inASchool);

/** All the languages at once: a file made in one can be sent by somebody who reads another. */
const EVERY_LANGUAGE = SUPPORTED_LOCALES.flatMap((locale) => [
  importTexts(locale),
  importTexts(locale, true),
]);

/** Every title that a column may have in a file. */
export function everyTitleOf(list: ListId, key: string): string[] {
  const titles = EVERY_LANGUAGE.map(({ lists }) => {
    const columns: Record<string, ColumnTexts | undefined> = lists[list].columns;
    return columns[key]?.label ?? key;
  });
  return [key, ...titles, ...(ALSO_CALLED[key] ?? [])];
}

/** Every word that stands for a value in a cell. */
export const everyWordFor = <Code extends string>(
  wordsOf: (texts: ImportTexts) => Record<Code, string>,
  code: Code,
): string[] => EVERY_LANGUAGE.map((texts) => wordsOf(texts)[code]);
