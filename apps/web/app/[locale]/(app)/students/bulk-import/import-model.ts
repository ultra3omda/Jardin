'use client';

import {
  STUDENT_IMPORT_FIELDS,
  STUDENT_IMPORT_HEADINGS,
  STUDENT_IMPORT_RELATIONS,
  type StudentImportField,
} from '@ecole-saas/shared';
import { useLocale, useTranslations } from 'next-intl';

import { downloadCsv, toCsv } from '@/lib/ui/export-csv';

type ModelLine = Partial<Record<StudentImportField, string>>;

/** Hands over a file to fill in, with two examples: the import reads the headings of all languages. */
export function useImportModel(): () => void {
  const locale = useLocale();
  const t = useTranslations('students.import');
  const headings = STUDENT_IMPORT_HEADINGS[locale];
  const relations = STUDENT_IMPORT_RELATIONS[locale];
  const home = {
    lastName: t('examples.lastName'),
    city: t('examples.city'),
    nationality: 'TN',
    country: 'TN',
    motherTongue: 'ar',
  };
  const examples: ModelLine[] = [
    {
      ...home,
      firstName: t('examples.girl'),
      dateOfBirth: '15/09/2020',
      sex: 'F',
      classroom: 'CP-A',
      parentEmail: 'parent1@exemple.tn',
      relationType: relations.MOTHER,
      siblingsCount: '0',
    },
    {
      ...home,
      firstName: t('examples.boy'),
      dateOfBirth: '08/03/2019',
      sex: 'M',
      classroom: 'CE1-B',
      parentEmail: 'parent2@exemple.tn',
      relationType: relations.FATHER,
      siblingsCount: '2',
    },
  ];
  const columns = STUDENT_IMPORT_FIELDS.map((field) => ({
    header: headings[field],
    value: (line: ModelLine) => line[field],
  }));
  return () => downloadCsv(`${t('modelName')}.csv`, toCsv(examples, columns));
}
