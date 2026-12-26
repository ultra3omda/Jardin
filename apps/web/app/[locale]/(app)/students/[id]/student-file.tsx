import { countryName, languageName } from '@ecole-saas/shared';
import { HeartPulse } from 'lucide-react';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';

import { DetailSection } from '@/components/crud/detail-page';
import { Notice } from '@/components/ui/notice';
import { WrittenText } from '@/components/ui/written-text';
import type { StudentFile } from '@/lib/api/students';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** One line of the file. Nothing at all when the reader may not know that there is one. */
function Field({ label, value }: { label: string; value: ReactNode }) {
  if (value === undefined) return null;
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words text-base text-foreground">
        {value === null || value === '' ? <span className="text-muted-foreground">—</span> : value}
      </dd>
    </div>
  );
}

function Subject({ title, children }: { title: string; children: ReactNode }) {
  return (
    <DetailSection title={title}>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>
    </DetailSection>
  );
}

/** The file of a pupil, as much of it as the reader is given. */
export function StudentFilePanels({ student }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const locale = useLocale();
  const { day } = useFormats();
  return (
    <>
      <Subject title={t('sections.identity')}>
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
      </Subject>
      <Subject title={t('sections.schooling')}>
        <Field label={tFields('class')} value={student.classroom} />
        <Field label={t('enrolmentDate')} value={day(student.enrollmentDate)} />
        <Field label={t('previousSchooling')} value={student.previousSchooling} />
      </Subject>
      <Subject title={t('sections.family')}>
        <Field label={t('contactEmail')} value={student.parentEmail} />
        <Field label={t('siblings')} value={student.siblingsCount} />
        <Field label={t('address')} value={student.addressLine} />
        <Field label={t('city')} value={student.city} />
        <Field label={t('postcode')} value={student.postalCode} />
        <Field
          label={t('country')}
          value={student.country && countryName(student.country, locale)}
        />
      </Subject>
      {student.medicalNotes && (
        <DetailSection title={t('medicalNotes')}>
          {/* It was there with the page: nothing to interrupt a screen reader for. */}
          <Notice
            role="caution"
            announce={false}
            icon={<HeartPulse className="h-5 w-5 shrink-0" aria-hidden="true" />}
          >
            <WrittenText>{student.medicalNotes}</WrittenText>
          </Notice>
        </DetailSection>
      )}
    </>
  );
}
