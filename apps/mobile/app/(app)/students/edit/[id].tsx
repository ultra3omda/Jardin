import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { ForDirection } from '@/components/students/for-direction';
import { StudentFileError } from '@/components/students/student-file-error';
import { StudentForm } from '@/components/students/student-form';
import { getStudent } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/store';

/** Corrects the file of a pupil. The button that leads here is only shown to the direction. */
export default function EditStudentScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const role = useAuthStore((s) => s.user?.role);
  const isAllowed = role === 'SCHOOL_ADMIN';

  const {
    data: student,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['student', id],
    queryFn: () => getStudent(id!),
    enabled: !!id && isAllowed,
  });

  if (!isAllowed) return <ForDirection text={t('students.onlySchoolEdits')} />;
  if (student) {
    return (
      <StudentForm
        mode="edit"
        student={student}
        onSuccess={(s) =>
          router.replace({ pathname: '/(app)/students/[id]', params: { id: s.id } })
        }
        onCancel={() => router.back()}
      />
    );
  }
  return (
    <View
      style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.paper[50] }}
    >
      {isLoading ? (
        <ActivityIndicator color={colors.ambre[500]} />
      ) : (
        <StudentFileError error={error} onRetry={() => void refetch()} />
      )}
    </View>
  );
}
