import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ConfirmDialog } from '@klasso/ui-mobile';
import { ACTIVITIES_KEY, deleteActivity, type Activity } from '@/lib/api/activities';
import { ActivityList } from './activity-list';
import { ActivitySheet } from './activity-sheet';

interface StaffActivitiesProps {
  /** Whether a new activity is being recorded: each screen has its own button for it. */
  isWriting: boolean;
  onWritten: () => void;
}

/** The activities as the staff sees them: to record, to fill with those who came, to remove. */
export function StaffActivities({ isWriting, onWritten }: StaffActivitiesProps) {
  const [enrolling, setEnrolling] = useState<Activity | null>(null);
  const [removing, setRemoving] = useState<Activity | null>(null);

  return (
    <View>
      <ActivityList
        whenEmpty="Enregistrez la première avec « Nouvelle activité »."
        actionsOf={(activity) => (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            {activity.classId ? (
              <Button
                label="Inscrire les présents"
                accessibilityLabel={`Inscrire les présents : ${activity.name}`}
                variant="secondary"
                onPress={() => setEnrolling(activity)}
              />
            ) : null}
            <Button
              label="Supprimer"
              accessibilityLabel={`Supprimer : ${activity.name}`}
              variant="ghost"
              onPress={() => setRemoving(activity)}
            />
          </View>
        )}
      />
      {isWriting ? <ActivitySheet onClose={onWritten} /> : null}
      {enrolling ? <ActivitySheet activity={enrolling} onClose={() => setEnrolling(null)} /> : null}
      {removing ? <RemoveActivity activity={removing} onClose={() => setRemoving(null)} /> : null}
    </View>
  );
}

function RemoveActivity({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const queryClient = useQueryClient();
  const removal = useMutation({
    mutationFn: () => deleteActivity(activity.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY });
      onClose();
    },
  });
  return (
    <ConfirmDialog
      visible
      title="Supprimer cette activité ?"
      message={
        removal.error
          ? `L'activité n'est pas supprimée. ${removal.error.message}`
          : `« ${activity.name} » : ni les parents ni l'équipe ne la verront plus.`
      }
      confirmLabel="Supprimer"
      destructive
      loading={removal.isPending}
      onConfirm={() => removal.mutate()}
      onCancel={onClose}
    />
  );
}
