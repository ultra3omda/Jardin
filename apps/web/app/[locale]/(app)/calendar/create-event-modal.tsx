'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS, TEXTAREA_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { CALENDAR_EVENT_TYPES, useCreateEvent, type CalendarEvent } from '@/lib/api/calendar';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';
import { eventSchema, type EventValues } from '@/lib/validation/calendar.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  onClose: () => void;
  /** Receives the event with the school year it falls in, which may not be the one on screen. */
  onAdded: (event: CalendarEvent) => void;
}

function useEventForm({ onClose, onAdded }: Props) {
  const t = useTranslations('calendar');
  const toast = useToast();
  const create = useCreateEvent();
  const form = useForm<EventValues>({
    resolver: useSchemaResolver(eventSchema),
    defaultValues: { title: '', type: 'EVENT', startDate: '', endDate: '', notes: '' },
  });
  const submit = form.handleSubmit(({ notes, ...event }) =>
    create.mutate(
      { ...event, notes: notes || undefined },
      {
        onSuccess: (added) => {
          toast.success(t('added'));
          onAdded(added);
          onClose();
        },
      },
    ),
  );
  return { form, submit, create };
}

/** Adds an event to the calendar. Mounted only while it is open. */
export function CreateEventModal(props: Props): JSX.Element {
  const { onClose } = props;
  const t = useTranslations('calendar');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const { form, submit, create } = useEventForm(props);
  const { register, formState } = form;
  const { errors, isDirty } = formState;

  return (
    <Modal open title={t('new')} onClose={onClose} dismissible={!isDirty} isBusy={create.isPending}>
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        <FormField label={tFields('title')} error={errors.title?.message}>
          <Input required dir="auto" placeholder={t('titleExample')} {...register('title')} />
        </FormField>
        <FormField label={tFields('type')} error={errors.type?.message}>
          <select required className={SELECT_CLASS} {...register('type')}>
            {CALENDAR_EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`types.${type}`)}
              </option>
            ))}
          </select>
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={tFields('start')} error={errors.startDate?.message}>
            <Input required type="date" {...register('startDate')} />
          </FormField>
          <FormField label={tFields('end')} hint={t('oneDayHint')} error={errors.endDate?.message}>
            <Input required type="date" {...register('endDate')} />
          </FormField>
        </div>
        <FormField label={t('details')} error={errors.notes?.message}>
          <textarea rows={3} dir="auto" className={TEXTAREA_CLASS} {...register('notes')} />
        </FormField>
        {create.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(create.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {tCommon(create.isPending ? 'adding' : 'add')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
