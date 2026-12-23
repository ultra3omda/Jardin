import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';
import { ACTIVITIES_KEY, deleteActivity, type Activity } from '@/lib/api/activities';
import { ActivityList } from './activity-list';
import { ActivitySheet } from './activity-sheet';
import { ConfirmedAction } from './confirmed-action';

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
      {removing ? (
        <ConfirmedAction
          title="Supprimer cette activité ?"
          message={`« ${removing.name} » : ni les parents ni l'équipe ne la verront plus.`}
          confirmLabel="Supprimer"
          destructive
          act={() => deleteActivity(removing.id)}
          outdates={ACTIVITIES_KEY}
          notDone="L'activité n'est pas supprimée."
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}
