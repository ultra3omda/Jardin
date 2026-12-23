import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ForDirection } from '@/components/students/for-direction';
import { StudentForm } from '@/components/students/student-form';
import { useAuthStore } from '@/lib/auth/store';

/** Adds a pupil. The button that leads here is only shown to the direction. */
export default function NewStudentScreen() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  if (role !== 'SCHOOL_ADMIN') return <ForDirection text={t('students.onlySchoolAdds')} />;

  return (
    <StudentForm
      mode="create"
      onSuccess={(s) => router.replace({ pathname: '/(app)/students/[id]', params: { id: s.id } })}
      onCancel={() => router.back()}
    />
  );
}
