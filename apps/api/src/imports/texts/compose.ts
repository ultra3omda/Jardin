import {
  intlLocaleOf,
  type Locale,
  STUDENT_IMPORT_FIELDS,
  STUDENT_IMPORT_HEADINGS,
  type StudentImportField,
} from '@ecole-saas/shared';

import type { ColumnTexts } from './import-texts';

/** « Matin, Soir ou Aller-retour » */
export function eitherIn(locale: Locale): (words: readonly string[]) => string {
  const list = new Intl.ListFormat(intlLocaleOf(locale), { type: 'disjunction' });
  return (words) => list.format(words);
}

/** The columns of a pupils' file, under the headings that all its models have. */
export function pupilColumns(
  locale: Locale,
  shown: Record<StudentImportField, Omit<ColumnTexts, 'label'>>,
): Record<StudentImportField, ColumnTexts> {
  return Object.fromEntries(
    STUDENT_IMPORT_FIELDS.map((field) => [
      field,
      { label: STUDENT_IMPORT_HEADINGS[locale][field], ...shown[field] },
    ]),
  ) as Record<StudentImportField, ColumnTexts>;
}
