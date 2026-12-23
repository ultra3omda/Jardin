'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ActivityForm } from '@/components/crud/activity-form';
import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { createActivity, updateActivity, type Activity } from '@/lib/api/activities';
import { useClassChoices, useSchoolTimeZone, type ClassGroup } from '@/lib/api/classroom';
import { listTeachers } from '@/lib/api/staff';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useToast } from '@/lib/ui/use-toast';
import {
  activityInput,
  activityValues,
  type ActivityValues,
} from '@/lib/validation/activities.schemas';

/**
 * Who can run the activity. Only the direction may read the list of the teachers:
 * a teacher proposes themselves, and still sees who was chosen before.
 */
function useResponsibleOptions(activity?: Activity): { id: string; name: string }[] {
  const user = useAuthStore((s) => s.user);
  const isDirection = user?.role === 'SCHOOL_ADMIN';
  const teachers = useResource(['teachers', 'options'], listTeachers, { enabled: isDirection });

  const proposed = isDirection ? (teachers.data?.items ?? []) : user ? [user] : [];
  const options = proposed.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}` }));
  const { responsibleUserId: id, responsibleName: name } = activity ?? {};
  if (!id || !name || options.some((option) => option.id === id)) return options;
  return [{ id, name }, ...options];
}

/** The classes to choose from, with the one of the activity even before the list arrives. */
function useClassGroups(activity?: Activity): ClassGroup[] {
  const { groups } = useClassChoices();
  const { classId: id, className: name } = activity ?? {};
  if (!id || !name) return groups;
  if (groups.some(({ classes }) => classes.some((schoolClass) => schoolClass.id === id))) {
    return groups;
  }
  return [{ label: 'Classe actuelle', classes: [{ id, name }] }, ...groups];
}

/** A new activity needs a name only: what is not known yet is left out. */
function onlyKnown<T extends object>(input: T): T {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null)) as T;
}

export interface ActivityDialogProps {
  /** The activity to correct. Left out, a new one is written. */
  activity?: Activity;
  onClose: () => void;
}

export function ActivityDialog({ activity, onClose }: ActivityDialogProps) {
  const token = useAuthStore((s) => s.accessToken);
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const toast = useToast();
  const responsibleOptions = useResponsibleOptions(activity);
  const classGroups = useClassGroups(activity);

  const saving = useMutation({
    mutationFn: (values: ActivityValues) => {
      const input = activityInput(values, timeZone);
      return activity
        ? updateActivity(requireToken(token), activity.id, input)
        : createActivity(requireToken(token), onlyKnown(input));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['activities'] });
      toast.success(activity ? 'Activité enregistrée.' : 'Activité créée.');
      onClose();
    },
  });

  return (
    <CrudModal
      open
      title={activity ? "Modifier l'activité" : 'Nouvelle activité'}
      onClose={onClose}
      dismissible={false}
    >
      <ActivityForm
        defaultValues={activityValues(activity, timeZone)}
        submitLabel={activity ? 'Enregistrer' : 'Créer'}
        pending={saving.isPending}
        notSaved={<NotSaved what="L'activité n'est pas enregistrée." error={saving.error} />}
        responsibleOptions={responsibleOptions}
        classGroups={classGroups}
        onSubmit={(values) => saving.mutate(values)}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
