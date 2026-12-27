import { countryName, languageName } from '@ecole-saas/shared';
import { HeartPulse } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { DetailSection } from '@/components/crud/detail-page';
import { Notice } from '@/components/ui/notice';
import { WrittenText } from '@/components/ui/written-text';
import type { StudentFile } from '@/lib/api/students';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface Field {
  label: string;
  /** `undefined`: the reader may not know that there is one. */
  value: string | number | null | undefined;
}

const isEmpty = ({ value }: Field) => value === null || value === '';

/** One subject of the file. What nobody has filled in is named in one line, not one dash each. */
function Subject({ title, fields }: { title: string; fields: Field[] }) {
  const t = useTranslations('students');
  const { list } = useFormats();
  const known = fields.filter(({ value }) => value !== undefined);
  const filled = known.filter((field) => !isEmpty(field));
  const missing = known.filter(isEmpty).map(({ label }) => label);
  if (known.length === 0) return null;
  return (
    <DetailSection title={title}>
      {filled.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {filled.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap break-words text-base text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {missing.length > 0 && (
        <p className="text-sm text-muted-foreground">{t('notFilled', { fields: list(missing) })}</p>
      )}
    </DetailSection>
  );
}

/** Who the pupil is and where they stand at the school, as much of it as the reader is given. */
export function StudentFilePanels({ student }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const locale = useLocale();
  const { day } = useFormats();
  return (
    <>
      <Subject
        title={t('sections.identity')}
        fields={[
          { label: t('birthDate'), value: day(student.dateOfBirth) },
          { label: t('sex'), value: t(`sexes.${student.sex}`) },
          {
            label: t('nationality'),
            value: student.nationality && countryName(student.nationality, locale),
          },
          {
            label: t('motherTongue'),
            value: student.motherTongue && languageName(student.motherTongue, locale),
          },
        ]}
      />
      <Subject
        title={t('sections.schooling')}
        fields={[
          { label: tFields('class'), value: student.classroom },
          { label: t('enrolmentDate'), value: day(student.enrollmentDate) },
          { label: t('previousSchooling'), value: student.previousSchooling },
        ]}
      />
    </>
  );
}

/** Where the family lives and how to reach it: read with the parents. */
export function FamilyPanel({ student }: { student: StudentFile }) {
  const t = useSchoolTexts('students');
  const locale = useLocale();
  return (
    <Subject
      title={t('sections.family')}
      fields={[
        { label: t('contactEmail'), value: student.parentEmail },
        { label: t('siblings'), value: student.siblingsCount },
        { label: t('address'), value: student.addressLine },
        { label: t('city'), value: student.city },
        { label: t('postcode'), value: student.postalCode },
        { label: t('country'), value: student.country && countryName(student.country, locale) },
      ]}
    />
  );
}

/** What anybody who looks after the child must know, before everything else of the file. */
export function MedicalNotes({ notes }: { notes: string | null | undefined }) {
  const t = useSchoolTexts('students');
  if (!notes) return null;
  return (
    <DetailSection title={t('medicalNotes')}>
      {/* It was there with the page: nothing to interrupt a screen reader for. */}
      <Notice
        role="caution"
        announce={false}
        icon={<HeartPulse className="h-5 w-5 shrink-0" aria-hidden="true" />}
      >
        <WrittenText>{notes}</WrittenText>
      </Notice>
    </DetailSection>
  );
}
