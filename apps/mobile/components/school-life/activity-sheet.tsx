import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, FormSheet, Notice, Text, haptic } from '@klasso/ui-mobile';
import {
  ACTIVITIES_KEY,
  addPresentPupils,
  type Activity,
  type AddedPupils,
} from '@/lib/api/activities';
import { useClassChoices } from '@/lib/api/class-choices';
import { isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { ActivityFields } from './activity-fields';
import { useActivityForm, type ActivityForm } from './use-activity-form';

interface ActivitySheetProps {
  /** An activity to enrol the pupils of. Left out, the sheet records a new one first. */
  activity?: Activity;
  onClose: () => void;
}

/**
 * Records an activity, then enrols the pupils who came. Both steps share one
 * sheet: an iPhone does not open a second one while the first is closing.
 */
export function ActivitySheet({ activity: opened, onClose }: ActivitySheetProps) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const classes = useClassChoices();
  const [activity, setActivity] = useState(opened);

  const form = useActivityForm(classes.ownClassId, (saved) => {
    haptic('success');
    const day = saved.scheduledAt && isoDateIn(timeZone, new Date(saved.scheduledAt));
    // Nobody has come yet to an activity of tomorrow.
    if (saved.classId && day && day <= isoDateIn(timeZone)) setActivity(saved);
    else onClose();
  });
  const enrolment = useEnrolment(activity);

  if (activity) {
    return (
      <FormSheet
        visible
        title={t('activities.enrol')}
        onClose={onClose}
        isBusy={enrolment.isSaving}
        footer={<EnrolChoices enrolment={enrolment} isAskedFor={!!opened} onClose={onClose} />}
      >
        <EnrolmentFields activity={activity} enrolment={enrolment} />
      </FormSheet>
    );
  }
  return (
    <FormSheet
      visible
      title={t('activities.new')}
      onClose={onClose}
      isBusy={form.isSaving}
      footer={<RecordChoices form={form} isWaiting={classes.isLoading} onClose={onClose} />}
    >
      <ActivityFields form={form} classes={classes} />
    </FormSheet>
  );
}

interface RecordChoicesProps {
  form: ActivityForm;
  /** The classes are still coming: the one of the teacher is not known yet. */
  isWaiting: boolean;
  onClose: () => void;
}

function RecordChoices({ form, isWaiting, onClose }: RecordChoicesProps) {
  const { t } = useTranslation();
  return (
    <Choices
      failure={form.saveError && t('activities.notSaved', { reason: form.saveError.message })}
      cancelLabel={t('common.cancel')}
      onCancel={onClose}
      isSending={form.isSaving}
    >
      <Button
        label={t('common.create')}
        onPress={form.save}
        loading={form.isSaving}
        disabled={isWaiting}
      />
    </Choices>
  );
}

interface EnrolChoicesProps {
  enrolment: ReturnType<typeof useEnrolment>;
  /** The sheet was opened to enrol; else it follows the recording, and enrolling can wait. */
  isAskedFor: boolean;
  onClose: () => void;
}

function EnrolChoices({ enrolment, isAskedFor, onClose }: EnrolChoicesProps) {
  const { t } = useTranslation();
  if (enrolment.added) return <Button label={t('activities.done')} onPress={onClose} />;
  return (
    <Choices
      failure={enrolment.error && t('activities.notEnrolled', { reason: enrolment.error.message })}
      cancelLabel={isAskedFor ? t('common.cancel') : t('activities.later')}
      onCancel={onClose}
      isSending={enrolment.isSaving}
    >
      <Button
        label={t('activities.enrol')}
        onPress={enrolment.save}
        loading={enrolment.isSaving}
        disabled={!isCalendarDay(enrolment.day)}
      />
    </Choices>
  );
}

interface ChoicesProps {
  failure: string | null;
  cancelLabel: string;
  onCancel: () => void;
  isSending: boolean;
  children: ReactNode;
}

function Choices({ failure, cancelLabel, onCancel, isSending, children }: ChoicesProps) {
  return (
    <View style={{ gap: 10 }}>
      {failure ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert">
          {failure}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label={cancelLabel} variant="secondary" onPress={onCancel} disabled={isSending} />
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
}

/** The day whose roll call tells who came: the one of the activity unless another is typed. */
function useEnrolment(activity: Activity | undefined) {
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState<string | null>(null);
  const { scheduledAt } = activity ?? {};
  const day = typed ?? isoDateIn(timeZone, scheduledAt ? new Date(scheduledAt) : undefined);

  const adding = useMutation({
    mutationFn: ({ id }: Activity) => addPresentPupils(id, day),
    onSuccess: () => {
      haptic('success');
      return queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY });
    },
  });
  return {
    day,
    onDay: (text: string) => {
      setTyped(text);
      adding.reset();
    },
    save: () => activity && adding.mutate(activity),
    isSaving: adding.isPending,
    added: adding.data,
    error: adding.error,
  };
}

function addedText({ present, late }: AddedPupils): string {
  const came = present + late;
  if (came === 0) return i18n.t('activities.nobodyCame');
  const students = i18n.t('students.count', { count: came });
  return late > 0
    ? i18n.t('activities.enrolledLate', { students, late })
    : i18n.t('activities.enrolled', { students });
}

function EnrolmentFields({
  activity,
  enrolment,
}: {
  activity: Activity;
  enrolment: ReturnType<typeof useEnrolment>;
}) {
  const { t } = useTranslation();
  const { day, onDay, added } = enrolment;
  return (
    <>
      <Text style={{ marginBottom: 16 }}>
        {t('activities.enrolText', { name: activity.name, class: activity.className })}
      </Text>
      <FormField
        label={t('activities.rollCallDay')}
        value={day}
        onChangeText={onDay}
        error={isCalendarDay(day) ? undefined : t('fields.writeDate')}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      {added ? (
        // Nobody enrolled is not a failure, and not done either: it is to look at.
        <Notice
          role={added.present + added.late > 0 ? 'positive' : 'caution'}
          accessibilityLiveRegion="polite"
          style={{ marginBottom: 16 }}
        >
          {addedText(added)}
        </Notice>
      ) : null}
    </>
  );
}
