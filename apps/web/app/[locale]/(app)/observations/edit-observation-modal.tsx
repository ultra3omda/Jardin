'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
  type ObservationValues,
} from '@/lib/validation/observations.schemas';
import { ObservationFields } from './observation-fields';

export interface EditObservationModalProps {
  observation: Observation;
  onClose: () => void;
}

export function EditObservationModal({ observation, onClose }: EditObservationModalProps) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const { category, title, content, visibleToParent } = observation;
  const form = useForm<ObservationValues>({
    resolver: zodResolver(observationSchema),
    defaultValues: { category, title, content, visibleToParent },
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
      toast.success('Observation enregistrée.');
      onClose();
    },
  });

  return (
    <CrudModal open title="Modifier l'observation" onClose={onClose} dismissible={false}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit((values) => saving.mutate(values))} className="space-y-4">
          <p className="text-sm font-medium">{observation.studentName}</p>
          <ObservationFields />
          <NotSaved what="L'observation n'est pas enregistrée." error={saving.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving.isPending}>
              Annuler
            </Button>
            <Button type="submit" disabled={saving.isPending}>
              {saving.isPending ? 'En cours…' : 'Enregistrer'}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </CrudModal>
  );
}
