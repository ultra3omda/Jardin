'use client';

import { localDateTimeToIso } from '@ecole-saas/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { CrudModal } from '@/components/crud/crud-modal';
import { MediaField } from '@/components/crud/media-field';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ModalActions } from '@/components/ui/modal';
import { localDateTimeIn, useSchoolTimeZone } from '@/lib/api/classroom';
import {
  createObservation,
  createObservations,
  OBSERVATIONS_KEY,
  uploadObservationMedia,
} from '@/lib/api/observations';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import {
  MAX_OBSERVATION_MEDIA,
  newObservationSchema,
  type NewObservationValues,
} from '@/lib/validation/observations.schemas';
import { ObservationAudience } from './observation-audience';
import { ObservationFields } from './observation-fields';

/** Writes the observation for whom it is about, and says how many pupils have it. */
async function send(token: string, values: NewObservationValues, timeZone: string) {
  const { isGroup, studentId, studentIds, category, title, content, visibleToParent, media } =
    values;
  const observedAt = localDateTimeToIso(values.observedAt, timeZone);
  const observation = { category, title, content, observedAt, visibleToParent, media };
  if (isGroup) {
    return (await createObservations(token, { ...observation, studentIds })).created;
  }
  await createObservation(token, { ...observation, studentId });
  return 1;
}

export function CreateObservationModal({ onClose }: { onClose: () => void }) {
  const token = useAuthStore((s) => s.accessToken);
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [isSendingFiles, setSendingFiles] = useState(false);
  const form = useForm<NewObservationValues>({
    resolver: zodResolver(newObservationSchema),
    defaultValues: {
      isGroup: false,
      studentId: '',
      classId: '',
      studentIds: [],
      category: 'LANGAGE',
      title: '',
      content: '',
      observedAt: localDateTimeIn(timeZone, new Date().toISOString()),
      visibleToParent: false,
      media: [],
    },
  });
  const changeMedia = (media: NewObservationValues['media']) => form.setValue('media', media);

  const saving = useMutation({
    mutationFn: (values: NewObservationValues) => send(requireToken(token), values, timeZone),
    onSuccess: async (count) => {
      await queryClient.invalidateQueries({ queryKey: OBSERVATIONS_KEY });
      toast.success(count > 1 ? `Observation créée pour ${count} élèves.` : 'Observation créée.');
      onClose();
    },
  });
  const save = useSendOnce(saving.mutateAsync);

  return (
    <CrudModal open title="Nouvelle observation" onClose={onClose} dismissible={false}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(save)} className="space-y-4">
          <ObservationAudience />
          <FormField
            control={form.control}
            name="observedAt"
            render={({ field }) => (
              <FormItem required>
                <FormLabel>Observé le</FormLabel>
                <FormControl>
                  <Input type="datetime-local" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <ObservationFields />
          <MediaField
            label="Photos et films"
            addLabel="Ajouter des photos ou des films"
            accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime"
            max={MAX_OBSERVATION_MEDIA}
            media={form.watch('media')}
            send={uploadObservationMedia}
            onAdd={(added) => changeMedia([...form.getValues('media'), added])}
            onRemove={(removed) =>
              changeMedia(form.getValues('media').filter(({ url }) => url !== removed.url))
            }
            onSending={setSendingFiles}
          />
          <NotSaved what="L'observation n'est pas enregistrée." error={saving.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving.isPending}>
              Annuler
            </Button>
            <Button type="submit" disabled={saving.isPending || isSendingFiles}>
              {saving.isPending ? 'En cours…' : 'Créer'}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </CrudModal>
  );
}
