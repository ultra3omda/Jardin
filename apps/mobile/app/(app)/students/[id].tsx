import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { countryName, languageName } from '@ecole-saas/shared';
import { Avatar, Button, Card, ScreenHeader, colors, fonts, radius } from '@klasso/ui-mobile';
import { ArchiveButton, ArchivedNotice } from '@/components/students/student-archive';
import { StudentFileError } from '@/components/students/student-file-error';
import { CardSkeleton } from '@/components/ui/card-skeleton';
import { formatDay } from '@/lib/api/school-day';
import { getStudent, type StudentFile } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/store';

/** What the school does not give to the reader is left out; what is empty shows a dash. */
function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === undefined) return null;
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={{ fontSize: 12, fontFamily: fonts.body, color: colors.ink[500] }}>{label}</Text>
      <Text style={{ marginTop: 2, fontSize: 15, fontFamily: fonts.body, color: colors.ink[900] }}>
        {value === null || value === '' ? '—' : String(value)}
      </Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ marginBottom: 14 }}>
      <SectionTitle>{title}</SectionTitle>
      {children}
    </Card>
  );
}

function SectionTitle({ children, color = colors.ink[900] }: { children: string; color?: string }) {
  return (
    <Text accessibilityRole="header" style={{ fontSize: 17, fontFamily: fonts.bodyBold, color }}>
      {children}
    </Text>
  );
}

function placeOf({ status, classroom }: StudentFile): string {
  if (status === 'ALUMNI') return 'Ancien élève';
  return classroom ? `Classe ${classroom}` : 'Sans classe';
}

function initialsOf({ firstName, lastName }: StudentFile): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`;
}

/** The file of a pupil, as much of it as the reader is given. */
export default function StudentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isAdmin = useAuthStore((st) => st.user?.role) === 'SCHOOL_ADMIN';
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

  if (isLoading) {
    return (
      <View style={{ padding: 16, gap: 14 }}>
        <CardSkeleton height={56} />
        <CardSkeleton height={190} />
        <CardSkeleton height={190} />
      </View>
    );
  }
  if (!student) return <StudentFileError error={error} onRetry={() => void refetch()} />;

  const name = `${student.firstName} ${student.lastName}`;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <ScreenHeader
        title={name}
        subtitle={placeOf(student)}
        right={<Avatar initials={initialsOf(student)} size={44} />}
      />

      {student.archivedAt ? <ArchivedNotice student={student} canRestore={isAdmin} /> : null}
      {isAdmin && !student.archivedAt ? <Actions student={student} /> : null}

      <Section title="Identité">
        <Field label="Date de naissance" value={formatDay(student.dateOfBirth)} />
        <Field label="Sexe" value={student.sex === 'M' ? 'Masculin' : 'Féminin'} />
        <Field
          label="Nationalité"
          value={student.nationality && countryName(student.nationality)}
        />
        <Field
          label="Langue maternelle"
          value={student.motherTongue && languageName(student.motherTongue)}
        />
      </Section>

      <Section title="Scolarité">
        <Field label="Classe" value={student.classroom} />
        <Field label="Date d'inscription" value={formatDay(student.enrollmentDate)} />
        <Field label="Scolarité antérieure" value={student.previousSchooling} />
      </Section>

      <Section title="Famille et contact">
        <Field label="E-mail de contact" value={student.parentEmail} />
        <Field label="Frères et sœurs" value={student.siblingsCount} />
        <Field label="Adresse" value={student.addressLine} />
        <Field label="Ville" value={student.city} />
        <Field label="Pays" value={student.country && countryName(student.country)} />
      </Section>

      {student.medicalNotes ? <MedicalNotes text={student.medicalNotes} /> : null}

      <Button
        label="Voir le relevé de notes"
        onPress={() =>
          router.push({ pathname: '/(app)/bulletin/[id]', params: { id: student.id, name } })
        }
      />
    </ScrollView>
  );
}

function Actions({ student }: { student: StudentFile }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
      <View style={{ flex: 1 }}>
        <Button
          label="Modifier"
          variant="secondary"
          accessibilityLabel="Modifier l'élève"
          onPress={() =>
            router.push({ pathname: '/(app)/students/edit/[id]', params: { id: student.id } })
          }
        />
      </View>
      <ArchiveButton student={student} />
    </View>
  );
}

function MedicalNotes({ text }: { text: string }) {
  return (
    <View
      style={{
        marginBottom: 16,
        padding: 16,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.gold[500],
        backgroundColor: colors.gold[50],
      }}
    >
      <SectionTitle color={colors.warning}>Notes médicales</SectionTitle>
      <Text style={{ marginTop: 8, fontSize: 15, fontFamily: fonts.body, color: colors.ink[900] }}>
        {text}
      </Text>
    </View>
  );
}
