import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, Fab, colors, fonts } from '@klasso/ui-mobile';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { StudentRow } from '@/components/students/student-row';
import { SearchField } from '@/components/ui/search-field';
import { useArchivedStudents } from '@/lib/api/archived-students';
import { useMyChildren } from '@/lib/api/parent';
import { searchStudents, useStudentDirectory } from '@/lib/api/student-directory';
import { useAuthStore } from '@/lib/auth/store';
import { useRefreshControl } from '@/lib/use-refresh-control';

type StudentList = 'current' | 'archived';

/** The pupils of the school for its staff; for a parent, their own children. */
export default function StudentsListScreen() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'PARENT') return <MyChildrenScreen />;
  return <StaffStudentsScreen isAdmin={role === 'SCHOOL_ADMIN'} />;
}

function ScreenTitle({ children }: { children: string }) {
  return (
    <Text
      accessibilityRole="header"
      style={{ fontSize: 24, fontFamily: fonts.displayBold, color: colors.ink[900] }}
    >
      {children}
    </Text>
  );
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
          <ScreenTitle>{t('shell.tabs.child')}</ScreenTitle>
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

function StaffStudentsScreen({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [list, setList] = useState<StudentList>('current');
  const isArchive = list === 'archived';

  // The whole school is loaded once and searched here: a request per letter would
  // use up the quota shared by all the phones behind the school's connection.
  const current = useStudentDirectory({ enabled: !isArchive });
  const archived = useArchivedStudents({ enabled: isArchive });
  const { data: students, isFetching, refetch } = isArchive ? archived : current;
  const refreshControl = useRefreshControl(refetch);
  const found = useMemo(() => searchStudents(students ?? [], search), [students, search]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <FlatList
        data={found}
        keyExtractor={(student) => student.id}
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 96 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 16 }}>
            <ScreenTitle>{t('students.title')}</ScreenTitle>
            {isAdmin ? (
              <SegmentedTabs
                tabs={[
                  { value: 'current', label: t('students.current') },
                  { value: 'archived', label: t('students.archived') },
                ]}
                value={list}
                onChange={setList}
              />
            ) : null}
            <SearchField label={t('students.search')} value={search} onChange={setSearch} />
            {students?.length ? (
              <StudentCount found={found.length} total={students.length} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          students ? (
            <NoStudent search={search} isArchive={isArchive} />
          ) : isFetching ? (
            <Waiting />
          ) : (
            <ErrorState message={t('fields.studentsNotLoaded')} onRetry={() => void refetch()} />
          )
        }
        renderItem={({ item }) => <StudentRow student={item} />}
      />
      {isAdmin ? (
        <Fab
          label={t('students.add')}
          extended
          onPress={() => router.push('/(app)/students/new')}
        />
      ) : null}
    </View>
  );
}

/** "600 élèves", or "1 élève sur 600" while a name is looked for. */
function StudentCount({ found, total }: { found: number; total: number }) {
  const { t } = useTranslation();
  const count = t('students.count', { count: found });
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={{ fontSize: 12, color: colors.ink[500], fontFamily: fonts.body }}
    >
      {found === total ? count : t('common.shownOf', { shown: count, total })}
    </Text>
  );
}

function NoStudent({ search, isArchive }: { search: string; isArchive: boolean }) {
  const { t } = useTranslation();
  if (search) {
    return (
      <EmptyState
        icon="search-outline"
        title={t('common.noResultFor', { text: search })}
        description={t('common.checkSpelling')}
      />
    );
  }
  return (
    <EmptyState
      icon="people-outline"
      title={isArchive ? t('students.noneArchived') : t('students.none')}
    />
  );
}
