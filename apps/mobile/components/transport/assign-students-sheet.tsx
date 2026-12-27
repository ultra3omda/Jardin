import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button, ErrorState, FormSheet, Picker, Skeleton, Text, haptic } from '@klasso/ui-mobile';
import { StudentMultiSelect } from '@/components/students/student-multi-select';
import { useStudentDirectory } from '@/lib/api/student-directory';
import {
  BUS_ROUTES_KEY,
  diffStudentAssignments,
  seatStudent,
  transportAssignmentsKey,
  unseatStudent,
  useTransportAssignments,
  type BusRoute,
} from '@/lib/api/transport';
import i18n from '@/lib/i18n';

interface AssignStudentsSheetProps {
  route: BusRoute;
  onClose: () => void;
}

/** The choice of no stop in particular. */
const NO_STOP = '';

/** How far a save went before it stopped, in pupils. */
function progress(saved: number, total: number): string {
  if (saved === 0) return i18n.t('transport.nothingSaved');
  return i18n.t('transport.savedOf', { count: saved, total });
}

/**
 * Sheet to assign students to a bus route (élève ↔ ligne), mounted while a line
 * is chosen. Pre-checks the students already on the route; on save, reconciles
 * the new selection against them, one student after the other. Those who are added
 * get on at the stop chosen here, both ways: the direction is chosen on the web only.
 */
export function AssignStudentsSheet({ route, onClose }: AssignStudentsSheetProps) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const studentsQuery = useStudentDirectory();
  const assignmentsQuery = useTransportAssignments(route.id);
  const students = studentsQuery.data;
  const seats = assignmentsQuery.data?.items ?? [];
  const riders = [...new Set(seats.map((seat) => seat.studentId))];

  // Null until somebody ticks: a list that reloads must not undo what they chose.
  const [chosen, setChosen] = useState<string[] | null>(null);
  const selected = chosen ?? riders;
  const [stopId, setStopId] = useState(NO_STOP);

  const saveM = useMutation({
    mutationFn: async () => {
      const { toAdd, toRemove } = diffStudentAssignments(riders, selected);
      const changes = [
        ...toAdd.map((id) => ({
          id,
          save: () => seatStudent(id, route.id, stopId || undefined),
        })),
        ...toRemove.map((id) => ({ id, save: () => unseatStudent(id, seats) })),
      ];
      for (const [saved, { id, save }] of changes.entries()) {
        try {
          await save();
        } catch (error) {
          const pupil = students?.find((student) => student.id === id);
          const reason = error instanceof Error ? error.message : '';
          const said = pupil
            ? t('common.labelled', {
                label: `${pupil.firstName} ${pupil.lastName}`,
                value: reason,
              })
            : reason;
          throw new Error(`${progress(saved, changes.length)} ${said}`);
        }
      }
    },
    onSuccess: () => {
      haptic('success');
      onClose();
    },
    // After a failure too: the pupils saved before it are on the line now.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: BUS_ROUTES_KEY });
      void qc.invalidateQueries({ queryKey: transportAssignmentsKey(route.id) });
    },
  });

  // Saving compares the selection with the current passengers: it needs both lists.
  const isReady = !!students && !!assignmentsQuery.data;
  const isLoading = !isReady && (studentsQuery.isFetching || assignmentsQuery.isFetching);

  return (
    <FormSheet
      visible
      title={t('common.labelled', { label: t('transport.assign'), value: route.name })}
      onClose={onClose}
      isBusy={saveM.isPending}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button
              label={t('common.cancel')}
              variant="secondary"
              onPress={onClose}
              disabled={saveM.isPending}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={t('common.save')}
              onPress={() => saveM.mutate()}
              loading={saveM.isPending}
              disabled={!isReady}
            />
          </View>
        </View>
      }
    >
      {isLoading ? (
        <View
          style={{ gap: 12, marginVertical: 8 }}
          accessibilityRole="progressbar"
          accessibilityLabel={t('common.loading')}
        >
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={48} shape="block" />
          ))}
        </View>
      ) : !isReady ? (
        <ErrorState
          message={t('transport.ridersNotLoaded')}
          onRetry={() => {
            void studentsQuery.refetch();
            void assignmentsQuery.refetch();
          }}
        />
      ) : (
        <>
          {route.stops.length > 0 ? (
            <Picker
              label={t('transport.stopOfAdded')}
              value={stopId}
              onChange={setStopId}
              options={[
                { value: NO_STOP, label: t('transport.family.withoutStop') },
                ...route.stops.map(({ id, name, pickupTime }) => ({
                  value: id,
                  label: name,
                  hint: pickupTime ?? undefined,
                })),
              ]}
            />
          ) : null}
          <StudentMultiSelect
            students={students}
            value={selected}
            onChange={setChosen}
            emptyHint={t('students.noneInSchool')}
          />
        </>
      )}
      {saveM.error ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert" style={{ marginTop: 8 }}>
          {saveM.error.message}
        </Text>
      ) : null}
    </FormSheet>
  );
}
