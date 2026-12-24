'use client';

import { useTranslations } from 'next-intl';

import { DirectionOnly } from '@/components/students/direction-only';
import { PageHeader } from '@/components/ui/page-header';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { BulkImportForm } from './bulk-import-form';

/** V2 — Module Élèves : page `/students/bulk-import` (fichier Excel ou CSV). */
export default function BulkImportPage() {
  const t = useSchoolTexts('students.import');
  const tImports = useTranslations('imports');
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t('title')} description={tImports('intro')} />
      <DirectionOnly refusal={t('refused')}>
        <BulkImportForm />
      </DirectionOnly>
    </div>
  );
}
