'use client';

import { STUDENT_IMPORT_HEADINGS, type StudentImportField } from '@ecole-saas/shared';
import { useLocale, useTranslations } from 'next-intl';

import { ApiError } from '@/lib/api/http';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';

/** Why a whole file was refused, the columns it lacks named as the model names them. */
export function useImportRefusal(): (error: unknown) => string {
  const locale = useLocale();
  const t = useTranslations('students.import');
  const { list } = useFormats();
  const errorText = useErrorMessage();
  return (error) => {
    const missing = missingColumns(error);
    if (missing.length === 0) return errorText(error);
    const headings = missing.map((field) => STUDENT_IMPORT_HEADINGS[locale][field]);
    return t('columnsMissing', { columns: list(headings) });
  };
}

function missingColumns(error: unknown): StudentImportField[] {
  const { columns } = ((error instanceof ApiError && error.body) || {}) as { columns?: unknown };
  if (!Array.isArray(columns)) return [];
  return columns.filter((name): name is StudentImportField => name in STUDENT_IMPORT_HEADINGS.fr);
}
