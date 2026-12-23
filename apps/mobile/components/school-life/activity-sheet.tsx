import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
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
        title="Inscrire les présents"
        onClose={onClose}
        footer={
          enrolment.added ? (
            <Button label="Terminé" onPress={onClose} />
          ) : (
            <Choices
              failure={failureText("Les présents n'ont pas été inscrits.", enrolment.error)}
              cancelLabel={opened ? 'Annuler' : 'Plus tard'}
              onCancel={onClose}
            >
              <Button
                label="Inscrire les présents"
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
      title="Nouvelle activité"
      onClose={onClose}
      footer={
        <Choices
          failure={failureText("L'activité n'est pas enregistrée.", form.saveError)}
          cancelLabel="Annuler"
          onCancel={onClose}
        >
          <Button
            label="Créer"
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

function failureText(what: string, error: Error | null): string | null {
  return error && `${what} ${error.message}`;
}

interface ChoicesProps {
  failure: string | null;
  cancelLabel: string;
  onCancel: () => void;
  children: React.ReactNode;
}

function Choices({ failure, cancelLabel, onCancel, children }: ChoicesProps) {
  return (
    <View style={{ gap: 10 }}>
      {failure ? (
        <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.status.danger500 }}>
          {failure}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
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
  if (came === 0) return "Aucun élève n'était présent ce jour-là : personne n'est inscrit.";
  const pupils = `${came} élève${came > 1 ? 's' : ''}`;
  return `Inscription faite : ${pupils}${late > 0 ? `, dont ${late} en retard` : ''}.`;
}

function EnrolmentFields({
  activity,
  enrolment,
}: {
  activity: Activity;
  enrolment: ReturnType<typeof useEnrolment>;
}) {
  const { day, onDay, added } = enrolment;
  return (
    <>
      <Text style={{ fontSize: 14, color: colors.ink[700], lineHeight: 20, marginBottom: 14 }}>
        « {activity.name} » : les élèves de {activity.className ?? 'la classe'} venus ce jour-là
        sont inscrits, même ceux arrivés en retard.
      </Text>
      <FormField
        label="Jour de l'appel"
        value={day}
        onChangeText={onDay}
        error={isCalendarDay(day) ? undefined : 'Écrivez la date ainsi : 2026-10-15'}
        placeholder="AAAA-MM-JJ"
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
