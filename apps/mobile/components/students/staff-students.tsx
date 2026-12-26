import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, ErrorState, Fab, Text, semantic } from '@klasso/ui-mobile';
import { RowSkeletons } from '@/components/lists/row-skeletons';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { StudentRow } from '@/components/students/student-row';
import { SearchField } from '@/components/ui/search-field';
import { SectionHeading } from '@/components/ui/section-heading';
import { TextLink } from '@/components/ui/text-link';
import { useArchivedStudents } from '@/lib/api/archived-students';
import { searchStudents, useStudentDirectory } from '@/lib/api/student-directory';
import { SPOTS } from '@/lib/illustrations';
import { useRefreshControl } from '@/lib/use-refresh-control';

type StudentList = 'current' | 'archived';

/** The pupils of the school, for its team: looked for by name, opened by a touch on their row. */
export function StaffStudentsScreen({ isAdmin }: { isAdmin: boolean }) {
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
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <FlatList
        data={found}
        keyExtractor={(student) => student.id}
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 96 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 16 }}>
            <SectionHeading section="students" title={t('students.title')} />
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
            <NoStudent
              search={search}
              isArchive={isArchive}
              canFill={isAdmin}
              onClear={() => setSearch('')}
            />
          ) : isFetching ? (
            <RowSkeletons />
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
    <Text variant="hint" tone="muted" accessibilityLiveRegion="polite">
      {found === total ? count : t('common.shownOf', { shown: count, total })}
    </Text>
  );
}

interface NoStudentProps {
  search: string;
  isArchive: boolean;
  /** The direction fills the list: it is shown how. */
  canFill: boolean;
  onClear: () => void;
}

/**
 * A search that finds nothing keeps an icon and offers to clear it; a school without a pupil has
 * its picture, and the two ways to fill the list for who can: the button at the bottom adds one.
 */
function NoStudent({ search, isArchive, canFill, onClear }: NoStudentProps) {
  const { t } = useTranslation();
  if (search) {
    return (
      <View>
        <EmptyState
          icon="search-outline"
          title={t('common.noResultFor', { text: search })}
          description={t('common.checkSpelling')}
        />
        <TextLink label={t('students.clearSearch')} onPress={onClear} />
      </View>
    );
  }
  if (isArchive) return <EmptyState icon="people-outline" title={t('students.noneArchived')} />;
  return (
    <View>
      <EmptyState
        picture={SPOTS['aucun-eleve']}
        title={t('students.none')}
        description={canFill ? t('students.fillList') : undefined}
      />
      {canFill ? (
        <TextLink
          label={t('students.importList')}
          onPress={() => router.push('/(app)/manage/imports')}
        />
      ) : null}
    </View>
  );
}
