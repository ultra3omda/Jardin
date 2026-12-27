import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { countryName, languageName } from '@ecole-saas/shared';
import {
  Button,
  Notice,
  ScreenHeader,
  Skeleton,
  StatusChip,
  Text,
  semantic,
  useDelayedFlag,
} from '@klasso/ui-mobile';
import { Initials } from '@/components/lists/initials';
import { ArchiveButton, ArchiveNotice } from '@/components/students/student-archive';
import { StudentFileError } from '@/components/students/student-file-error';
import { StudentParents } from '@/components/students/student-parents';
import { formatDay } from '@/lib/api/school-day';
import { getStudent, type StudentFile } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/store';
import i18n, { currentLanguage } from '@/lib/i18n';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Between two sections of a file (MASTER.md § 6). */
const BETWEEN_SECTIONS = 32;
/** The initials at the head of a file. */
const HEAD_MARK = 56;

/** What the school does not give to the reader is left out; what is empty shows a dash. */
function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === undefined) return null;
  return (
    <View>
      <Text variant="hint" tone="muted">
        {label}
      </Text>
      <Text>{value === null || value === '' ? '—' : String(value)}</Text>
    </View>
  );
}

/** A part of the file, on the paper: a file is read, its parts are not cards to open. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12, marginBottom: BETWEEN_SECTIONS }}>
      <Text variant="section" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Where the pupil is; who left the school is said by a chip, under the name. */
function placeOf({ status, classroom }: StudentFile): string | undefined {
  if (status === 'ALUMNI') return undefined;
  if (!classroom) return i18n.t('children.noClass');
  return i18n.t('students.inClass', { name: classroom });
}

/** The file of a pupil, as much of it as the reader is given. */
export default function StudentDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isAdmin = useAuthStore((st) => st.user?.role) === 'SCHOOL_ADMIN';
  const isNursery = useAuthStore((st) => st.tenant?.type) === 'KINDERGARTEN';
  const {
    data: student,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['student', id],
    queryFn: () => getStudent(id!),
    enabled: !!id,
  });
  const refreshControl = useRefreshControl(refetch);

  if (isLoading) return <FilePlaceholder />;
  if (!student) return <StudentFileError error={error} onRetry={() => void refetch()} />;

  const name = `${student.firstName} ${student.lastName}`;
  const language = currentLanguage();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      <ScreenHeader
        title={name}
        help={placeOf(student)}
        actions={
          <Initials firstName={student.firstName} lastName={student.lastName} size={HEAD_MARK} />
        }
      />
      {student.status === 'ALUMNI' ? (
        <StatusChip
          domain="student"
          value="ALUMNI"
          label={t('students.former')}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <ArchiveNotice student={student} canRestore={isAdmin} />
      {isAdmin && !student.archivedAt ? <Actions student={student} /> : null}

      <Section title={t('students.sections.identity')}>
        <Field label={t('students.birthDate')} value={formatDay(student.dateOfBirth)} />
        <Field label={t('students.sex')} value={t(`students.sexes.${student.sex}`)} />
        <Field
          label={t('students.nationality')}
          value={student.nationality && countryName(student.nationality, language)}
        />
        <Field
          label={t('students.motherTongue')}
          value={student.motherTongue && languageName(student.motherTongue, language)}
        />
      </Section>

      <Section title={t('students.sections.schooling')}>
        <Field label={t('fields.class')} value={student.classroom} />
        <Field label={t('students.enrolmentDate')} value={formatDay(student.enrollmentDate)} />
        <Field label={t('students.previousSchooling')} value={student.previousSchooling} />
      </Section>

      <Section title={t('students.sections.parents')}>
        <StudentParents studentId={student.id} />
      </Section>

      <Section title={t('students.sections.family')}>
        <Field label={t('students.contactEmail')} value={student.parentEmail} />
        <Field label={t('students.siblings')} value={student.siblingsCount} />
        <Field label={t('students.address')} value={student.addressLine} />
        <Field label={t('students.city')} value={student.city} />
        <Field
          label={t('students.country')}
          value={student.country && countryName(student.country, language)}
        />
      </Section>

      {student.medicalNotes ? (
        // An allergy or a treatment asks for care: it is seen before it is read (MASTER.md § 4.3).
        <Notice
          role="negative"
          title={t('students.medicalNotes')}
          style={{ marginBottom: BETWEEN_SECTIONS }}
        >
          {student.medicalNotes}
        </Notice>
      ) : null}

      {isNursery ? null : (
        <Button
          label={t('students.seeMarks')}
          onPress={() =>
            router.push({ pathname: '/(app)/bulletin/[id]', params: { id: student.id, name } })
          }
        />
      )}
    </ScrollView>
  );
}

/** Nothing for a short wait, then the shape of the file (MASTER.md § 8). */
function FilePlaceholder() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ padding: 16, gap: BETWEEN_SECTIONS }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 8 }}>
          <Skeleton width="70%" height={28} />
          <Skeleton width="40%" height={14} />
        </View>
        <Skeleton width={HEAD_MARK} height={HEAD_MARK} shape="circle" />
      </View>
      {[0, 1].map((section) => (
        <View key={section} style={{ gap: 12 }}>
          <Skeleton width="45%" height={18} />
          <Skeleton width="80%" height={14} />
          <Skeleton width="60%" height={14} />
          <Skeleton width="70%" height={14} />
        </View>
      ))}
    </View>
  );
}

function Actions({ student }: { student: StudentFile }) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', gap: 12, marginBottom: BETWEEN_SECTIONS }}>
      <View style={{ flex: 1 }}>
        <Button
          label={t('common.edit')}
          variant="secondary"
          accessibilityLabel={t('students.edit')}
          onPress={() =>
            router.push({ pathname: '/(app)/students/edit/[id]', params: { id: student.id } })
          }
        />
      </View>
      <ArchiveButton student={student} />
    </View>
  );
}
