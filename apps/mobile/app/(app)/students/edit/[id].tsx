import { RADIUS_PX } from '@ecole-saas/shared';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Skeleton, semantic, useDelayedFlag } from '@klasso/ui-mobile';
import { StudentFileError } from '@/components/students/student-file-error';
import { StudentForm } from '@/components/students/student-form';
import { ClosedScreen } from '@/components/ui/closed-screen';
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

  if (!isAllowed) return <ClosedScreen text={t('students.onlySchoolEdits')} />;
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
  if (isLoading) return <FormPlaceholder />;
  return (
    <View
      style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: semantic.page }}
    >
      <StudentFileError error={error} onRetry={() => void refetch()} />
    </View>
  );
}

const FIELD_HEIGHT = 48;

/** Nothing for a short wait, then the shape of the form (MASTER.md § 8). */
function FormPlaceholder() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  return (
    <View style={{ flex: 1, padding: 16, backgroundColor: semantic.page }}>
      {isShown ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t('common.loading')}
          style={{ gap: 16 }}
        >
          <Skeleton width="40%" height={18} />
          {[0, 1, 2, 3].map((field) => (
            <View key={field} style={{ gap: 8 }}>
              <Skeleton width="30%" height={14} />
              <Skeleton height={FIELD_HEIGHT} radius={RADIUS_PX.control} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
