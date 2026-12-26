import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Fab, Skeleton, semantic, useDelayedFlag } from '@klasso/ui-mobile';
import { AssignTeacherSheet } from '@/components/classes/assign-teacher-sheet';
import { ManagedClassCard } from '@/components/classes/managed-class-card';
import { NewClassSheet } from '@/components/classes/new-class-sheet';
import { ScheduleEditorSheet } from '@/components/classes/schedule-editor-sheet';
import { YearPicker } from '@/components/classes/year-picker';
import { useMyClasses, type ClassSummary } from '@/lib/api/classes';
import { useClassesOfYear } from '@/lib/school/class-years';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** What is open over the list. */
type Task = { kind: 'create' } | { kind: 'assign' | 'schedule'; schoolClass: ClassSummary };

/** The classes of one school year, the one in progress to begin with. */
export default function ManageClassesScreen() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useMyClasses(false);
  const { classes, year, years, showYear } = useClassesOfYear(data ?? []);
  const [task, setTask] = useState<Task | null>(null);
  const close = () => setTask(null);
  const refreshControl = useRefreshControl(refetch);

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
        refreshControl={refreshControl}
      >
        <YearPicker years={years} value={year} onChange={showYear} />
        {isLoading ? (
          <CardPlaceholders />
        ) : !data ? (
          <ErrorState message={t('fields.classesNotLoaded')} onRetry={() => void refetch()} />
        ) : classes.length === 0 ? (
          <EmptyState
            icon="school-outline"
            title={t('fields.noClass')}
            description={t('classes.createFirst')}
          />
        ) : (
          <View style={{ gap: 16 }}>
            {classes.map((schoolClass) => (
              <ManagedClassCard
                key={schoolClass.id}
                schoolClass={schoolClass}
                onAssign={() => setTask({ kind: 'assign', schoolClass })}
                onSchedule={() => setTask({ kind: 'schedule', schoolClass })}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <Fab label={t('classes.new')} extended onPress={() => setTask({ kind: 'create' })} />

      {task?.kind === 'create' ? (
        <NewClassSheet
          onClose={close}
          onCreated={({ schoolYear }) => {
            showYear(schoolYear);
            close();
          }}
        />
      ) : null}
      {task?.kind === 'assign' ? (
        <AssignTeacherSheet schoolClass={task.schoolClass} onClose={close} />
      ) : null}
      {task?.kind === 'schedule' ? (
        <ScheduleEditorSheet schoolClass={task.schoolClass} onClose={close} />
      ) : null}
    </View>
  );
}

/** As high as a class with its two buttons. */
const CARD_HEIGHT = 176;

/** Nothing for a short wait, then the shape of the cards (MASTER.md § 8). */
function CardPlaceholders() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16 }}
    >
      {[0, 1, 2].map((placeholder) => (
        <Skeleton key={placeholder} height={CARD_HEIGHT} shape="block" />
      ))}
    </View>
  );
}
