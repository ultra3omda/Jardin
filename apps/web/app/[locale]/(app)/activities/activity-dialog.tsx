'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { ActivityForm } from '@/components/crud/activity-form';
import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { createActivity, updateActivity, type Activity } from '@/lib/api/activities';
import { useClassChoices, useSchoolTimeZone, withClass } from '@/lib/api/classroom';
import { listTeachers } from '@/lib/api/staff';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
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
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const token = useAuthStore((s) => s.accessToken);
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const toast = useToast();
  const responsibleOptions = useResponsibleOptions(activity);
  const { groups } = useClassChoices();
  const tClasses = useSchoolTexts('classes');

  const saving = useMutation({
    mutationFn: (values: ActivityValues) => {
      const input = activityInput(values, timeZone);
      if (!activity) return createActivity(requireToken(token), onlyKnown(input));
      const changed = changedFields(activityValues(activity, timeZone), values);
      return updateActivity(requireToken(token), activity.id, onlyChanged(input, changed));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['activities'] });
      toast.success(t(activity ? 'saved' : 'created'));
      onClose();
    },
  });
  const save = useSendOnce(saving.mutateAsync);

  return (
    <CrudModal
      open
      title={t(activity ? 'editTitle' : 'new')}
      onClose={onClose}
      dismissible={false}
      isBusy={saving.isPending}
    >
      <ActivityForm
        defaultValues={activityValues(activity, timeZone)}
        submitLabel={tCommon(activity ? 'save' : 'create')}
        pending={saving.isPending}
        notSaved={<NotSaved what={t('notSaved')} error={saving.error} />}
        responsibleOptions={responsibleOptions}
        classGroups={withClass(groups, tClasses('current'), activity?.classId, activity?.className)}
        onSubmit={save}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
