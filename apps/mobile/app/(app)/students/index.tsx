import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, colors } from '@klasso/ui-mobile';
import { StaffStudentsScreen } from '@/components/students/staff-students';
import { StudentRow } from '@/components/students/student-row';
import { SectionHeading } from '@/components/ui/section-heading';
import { useMyChildren } from '@/lib/api/parent';
import { useAuthStore } from '@/lib/auth/store';

/** The pupils of the school for its staff; for a parent, their own children. */
export default function StudentsListScreen() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'PARENT') return <MyChildrenScreen />;
  return <StaffStudentsScreen isAdmin={role === 'SCHOOL_ADMIN'} />;
}

function Waiting() {
  return <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 32 }} />;
}

function MyChildrenScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data: children, isLoading, refetch } = useMyChildren();

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      data={children}
      keyExtractor={(child) => child.id}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
      ListHeaderComponent={
        <View style={{ marginBottom: 16 }}>
          <SectionHeading section="students" title={t('shell.tabs.child')} />
        </View>
      }
      ListEmptyComponent={
        isLoading ? (
          <Waiting />
        ) : !children ? (
          <ErrorState message={t('children.notLoaded')} onRetry={() => void refetch()} />
        ) : (
          <EmptyState
            icon="happy-outline"
            title={t('children.none')}
            description={t('children.noneText')}
          />
        )
      }
      renderItem={({ item }) => <StudentRow student={item} />}
    />
  );
}
