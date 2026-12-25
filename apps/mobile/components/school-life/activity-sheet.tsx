import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, FormField, FormSheet, colors } from '@klasso/ui-mobile';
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
import { useActivityForm } from './use-activity-form';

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
        footer={
          enrolment.added ? (
            <Button label={t('activities.done')} onPress={onClose} />
          ) : (
            <Choices
              failure={
                enrolment.error && t('activities.notEnrolled', { reason: enrolment.error.message })
              }
              cancelLabel={opened ? t('common.cancel') : t('activities.later')}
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
          )
        }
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
      footer={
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
            disabled={classes.isLoading}
          />
        </Choices>
      }
    >
      <ActivityFields form={form} classes={classes} />
    </FormSheet>
  );
}

interface ChoicesProps {
  failure: string | null;
  cancelLabel: string;
  onCancel: () => void;
  isSending: boolean;
  children: React.ReactNode;
}

function Choices({ failure, cancelLabel, onCancel, isSending, children }: ChoicesProps) {
  return (
    <View style={{ gap: 10 }}>
      {failure ? (
        <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.danger }}>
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY }),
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
      <Text style={{ fontSize: 14, color: colors.ink[700], lineHeight: 20, marginBottom: 14 }}>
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
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontSize: 14, fontWeight: '600', color: colors.ink[900], marginBottom: 14 }}
        >
          {addedText(added)}
        </Text>
      ) : null}
    </>
  );
}
