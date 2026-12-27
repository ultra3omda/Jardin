import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, haptic } from '@klasso/ui-mobile';
import { ACTIVITIES_KEY, deleteActivity, type Activity } from '@/lib/api/activities';
import { ActivityList } from './activity-list';
import { ActivitySheet } from './activity-sheet';
import { ConfirmedAction } from './confirmed-action';

interface StaffActivitiesProps {
  /** Whether a new activity is being recorded: each screen has its own button for it. */
  isWriting: boolean;
  onWritten: () => void;
}

interface StaffActionsProps {
  activity: Activity;
  onEnrol: () => void;
  onRemove: () => void;
}

/** What the staff does with one activity. Only one that has a class has pupils to enrol. */
function StaffActions({ activity: { name, classId }, onEnrol, onRemove }: StaffActionsProps) {
  const { t } = useTranslation();
  const named = (label: string) => t('common.labelled', { label, value: name });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 }}>
      {classId ? (
        <Button
          label={t('activities.enrol')}
          accessibilityLabel={named(t('activities.enrol'))}
          variant="secondary"
          onPress={onEnrol}
        />
      ) : null}
      <Button
        label={t('common.delete')}
        accessibilityLabel={named(t('common.delete'))}
        variant="ghost"
        onPress={onRemove}
      />
    </View>
  );
}

/** The activities as the staff sees them: to record, to fill with those who came, to remove. */
export function StaffActivities({ isWriting, onWritten }: StaffActivitiesProps) {
  const { t } = useTranslation();
  const [enrolling, setEnrolling] = useState<Activity | null>(null);
  const [removing, setRemoving] = useState<Activity | null>(null);

  /** The hand is warned before the question that removes. */
  function askToRemove(activity: Activity) {
    haptic('warning');
    setRemoving(activity);
  }

  return (
    <View>
      <ActivityList
        whenEmpty={t('activities.createFirst')}
        actionsOf={(activity) => (
          <StaffActions
            activity={activity}
            onEnrol={() => setEnrolling(activity)}
            onRemove={() => askToRemove(activity)}
          />
        )}
      />
      {isWriting ? <ActivitySheet onClose={onWritten} /> : null}
      {enrolling ? <ActivitySheet activity={enrolling} onClose={() => setEnrolling(null)} /> : null}
      {removing ? (
        <ConfirmedAction
          title={t('activities.removeQuestion')}
          message={t('activities.removeText', { name: removing.name })}
          confirmLabel={t('common.delete')}
          destructive
          act={() => deleteActivity(removing.id)}
          outdates={ACTIVITIES_KEY}
          notDone={t('activities.notRemoved')}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </View>
  );
}
