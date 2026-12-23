import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Fab, colors } from '@klasso/ui-mobile';
import { AssignTeacherSheet } from '@/components/classes/assign-teacher-sheet';
import { ManagedClassCard } from '@/components/classes/managed-class-card';
import { NewClassSheet } from '@/components/classes/new-class-sheet';
import { ScheduleEditorSheet } from '@/components/classes/schedule-editor-sheet';
import { YearPicker } from '@/components/classes/year-picker';
import { useMyClasses, type ClassSummary } from '@/lib/api/classes';
import { useClassesOfYear } from '@/lib/school/class-years';

/** What is open over the list. */
type Task = { kind: 'create' } | { kind: 'assign' | 'schedule'; schoolClass: ClassSummary };

/** The classes of one school year, the one in progress to begin with. */
export default function ManageClassesScreen() {
  const { data, isLoading, refetch } = useMyClasses(false);
  const { classes, year, years, showYear } = useClassesOfYear(data ?? []);
  const [task, setTask] = useState<Task | null>(null);
  const close = () => setTask(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }}>
        <YearPicker years={years} value={year} onChange={showYear} />
        {isLoading ? (
          <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
        ) : !data ? (
          <ErrorState
            message="Impossible de charger les classes."
            onRetry={() => void refetch()}
          />
        ) : classes.length === 0 ? (
          <EmptyState
            icon="school-outline"
            title="Aucune classe"
            description="Créez-en une avec le bouton +."
          />
        ) : (
          classes.map((schoolClass) => (
            <ManagedClassCard
              key={schoolClass.id}
              schoolClass={schoolClass}
              onAssign={() => setTask({ kind: 'assign', schoolClass })}
              onSchedule={() => setTask({ kind: 'schedule', schoolClass })}
            />
          ))
        )}
      </ScrollView>

      <Fab label="Nouvelle classe" extended onPress={() => setTask({ kind: 'create' })} />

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
      <ScheduleEditorSheet
        classId={task?.kind === 'schedule' ? task.schoolClass.id : null}
        className={task?.kind === 'schedule' ? task.schoolClass.name : ''}
        visible={task?.kind === 'schedule'}
        onClose={close}
      />
    </View>
  );
}
