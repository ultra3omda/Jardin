'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { CrudModal } from '@/components/crud/crud-modal';
import { DisciplineIncidentForm } from '@/components/crud/discipline-incident-form';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { useSchoolTimeZone } from '@/lib/api/classroom';
import {
  createIncident,
  DISCIPLINE_KEY,
  updateIncident,
  type DisciplineIncident,
} from '@/lib/api/discipline';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import {
  disciplineChanges,
  disciplineInput,
  disciplineValues,
  type DisciplineValues,
} from '@/lib/validation/discipline.schemas';

export interface IncidentDialogProps {
  /** The incident to correct. Left out, a new one is reported. */
  incident?: DisciplineIncident;
  onClose: () => void;
}

export function IncidentDialog({ incident, onClose }: IncidentDialogProps) {
  const t = useTranslations('discipline');
  const tCommon = useTranslations('common');
  const token = useAuthStore((s) => s.accessToken);
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const toast = useToast();

  const saving = useMutation({
    mutationFn: (values: DisciplineValues) =>
      incident
        ? updateIncident(requireToken(token), incident.id, disciplineChanges(incident, values))
        : createIncident(requireToken(token), disciplineInput(values)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DISCIPLINE_KEY });
      toast.success(t(incident ? 'saved' : 'reported'));
      onClose();
    },
  });
  const save = useSendOnce(saving.mutateAsync);

  return (
    <CrudModal
      open
      title={t(incident ? 'editTitle' : 'report')}
      onClose={onClose}
      dismissible={false}
      isBusy={saving.isPending}
    >
      <DisciplineIncidentForm
        defaultValues={incident ? disciplineValues(incident) : { occurredAt: isoDateIn(timeZone) }}
        studentName={incident?.studentName}
        submitLabel={incident ? tCommon('save') : t('send')}
        pending={saving.isPending}
        notSaved={<NotSaved what={t('notSaved')} error={saving.error} />}
        onSubmit={save}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
