'use client';

import { DirectionOnly } from '@/components/students/direction-only';
import { PageHeader } from '@/components/ui/page-header';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { CreateStudentForm } from './create-student-form';

/** V2 — Module Élèves : page création `/students/new`. */
export default function NewStudentPage() {
  const t = useSchoolTexts('students');
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t('new')} description={t('newIntro')} />
      <DirectionOnly refusal={t('newRefused')}>
        <CreateStudentForm />
      </DirectionOnly>
    </div>
  );
}
