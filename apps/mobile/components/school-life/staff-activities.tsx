import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const [enrolling, setEnrolling] = useState<Activity | null>(null);
  const [removing, setRemoving] = useState<Activity | null>(null);

  return (
    <View>
      <ActivityList
        whenEmpty={t('activities.createFirst')}
        actionsOf={(activity) => (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            {activity.classId ? (
              <Button
                label={t('activities.enrol')}
                accessibilityLabel={t('common.labelled', {
                  label: t('activities.enrol'),
                  value: activity.name,
                })}
                variant="secondary"
                onPress={() => setEnrolling(activity)}
              />
            ) : null}
            <Button
              label={t('common.delete')}
              accessibilityLabel={t('common.labelled', {
                label: t('common.delete'),
                value: activity.name,
              })}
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
