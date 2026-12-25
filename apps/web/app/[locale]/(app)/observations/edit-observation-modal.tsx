'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { OBSERVATIONS_KEY, updateObservation, type Observation } from '@/lib/api/observations';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import {
  observationChanges,
  observationSchema,
  observationValues,
  type ObservationValues,
} from '@/lib/validation/observations.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';
import { ObservationFields } from './observation-fields';

export interface EditObservationModalProps {
  observation: Observation;
  onClose: () => void;
}

export function EditObservationModal({ observation, onClose }: EditObservationModalProps) {
  const t = useTranslations('observations');
  const tCommon = useTranslations('common');
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const form = useForm<ObservationValues>({
    resolver: useSchemaResolver(observationSchema),
    defaultValues: observationValues(observation),
  });
  const saving = useMutation({
    mutationFn: (values: ObservationValues) =>
      updateObservation(
        requireToken(token),
        observation.id,
        observationChanges(observation, values),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: OBSERVATIONS_KEY });
      toast.success(t('saved'));
      onClose();
    },
  });

  return (
    <CrudModal
      open
      title={t('editTitle')}
      onClose={onClose}
      dismissible={false}
      isBusy={saving.isPending}
    >
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) => saving.mutate(values))}
          className="space-y-4"
        >
          <p className="text-sm font-medium">{observation.studentName}</p>
          <ObservationFields />
          <NotSaved what={t('notSaved')} error={saving.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={saving.isPending}>
              {tCommon(saving.isPending ? 'saving' : 'save')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </CrudModal>
  );
}
