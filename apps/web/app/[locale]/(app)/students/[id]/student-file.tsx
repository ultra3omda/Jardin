import { countryName, languageName } from '@ecole-saas/shared';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';

import { WrittenText } from '@/components/ui/written-text';
import type { StudentFile } from '@/lib/api/students';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** One line of the file. Nothing at all when the reader may not know that there is one. */
function Field({ label, value }: { label: string; value: ReactNode }) {
  if (value === undefined) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm">
        {value === null || value === '' ? <span className="text-muted-foreground">—</span> : value}
      </dd>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

/** The file of a pupil, as much of it as the reader is given. */
export function StudentFilePanels({ student }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const locale = useLocale();
  const { day } = useFormats();
  return (
    <div className="space-y-6">
      <Card title={t('sections.identity')}>
        <Field label={t('birthDate')} value={day(student.dateOfBirth)} />
        <Field label={t('sex')} value={t(`sexes.${student.sex}`)} />
        <Field
          label={t('nationality')}
          value={student.nationality && countryName(student.nationality, locale)}
        />
        <Field
          label={t('motherTongue')}
          value={student.motherTongue && languageName(student.motherTongue, locale)}
        />
      </Card>
      <Card title={t('sections.schooling')}>
        <Field label={tFields('class')} value={student.classroom} />
        <Field label={t('enrolmentDate')} value={day(student.enrollmentDate)} />
        <Field label={t('previousSchooling')} value={student.previousSchooling} />
      </Card>
      <Card title={t('sections.family')}>
        <Field label={t('contactEmail')} value={student.parentEmail} />
        <Field label={t('siblings')} value={student.siblingsCount} />
        <Field label={t('address')} value={student.addressLine} />
        <Field label={t('city')} value={student.city} />
        <Field label={t('postcode')} value={student.postalCode} />
        <Field
          label={t('country')}
          value={student.country && countryName(student.country, locale)}
        />
      </Card>
      {student.medicalNotes && (
        <section className="rounded-lg border-2 border-caution-dot/40 bg-caution-soft p-6 text-accent-foreground">
          <h2 className="mb-2 text-lg font-semibold">{t('medicalNotes')}</h2>
          <WrittenText className="text-sm">{student.medicalNotes}</WrittenText>
        </section>
      )}
    </div>
  );
}
