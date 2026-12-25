'use client';

import { useTranslations } from 'next-intl';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useAppointmentHosts, useAppointmentTypes, useCreateSlot } from '@/lib/api/appointments';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { fullName, roleName } from '@/lib/messaging/conversation';
import { useToast } from '@/lib/ui/use-toast';
import { slotSchema, type SlotValues } from '@/lib/validation/appointments.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const DEFAULT_DURATION = 30;
const MINUTES_PER_HOUR = 60;

function useSlotForm(onClose: () => void) {
  const t = useTranslations('appointments');
  const user = useAuthStore((s) => s.user);
  const clock = useSchoolClock();
  const toast = useToast();
  const create = useCreateSlot();
  const duration = useAppointmentTypes().data?.[0]?.durationMin ?? DEFAULT_DURATION;
  /** Teachers keep their own agenda; the others choose whose it is. */
  const isOwn = user?.role === 'TEACHER';
  const form = useForm<SlotValues>({
    resolver: useSchemaResolver(slotSchema),
    defaultValues: { staffUserId: isOwn ? user.id : '', day: '', start: '', end: '' },
  });

  const submit = form.handleSubmit(({ staffUserId, day, start, end }) =>
    create.mutate(
      {
        staffUserId,
        startsAt: clock.toInstant(`${day}T${start}`),
        endsAt: clock.toInstant(`${day}T${end}`),
      },
      {
        onSuccess: () => {
          toast.success(t('slotCreated'));
          onClose();
        },
      },
    ),
  );
  const { dirtyFields } = form.formState;
  const suggestEnd = (start: string): void => {
    if (!dirtyFields.end) form.setValue('end', later(start, duration));
  };
  return { form, submit, create, isOwn, suggestEnd, today: clock.today() };
}

/** A time (`HH:mm`) so many minutes after another; empty when it is on the next day. */
function later(time: string, minutes: number): string {
  if (!time) return '';
  const [hour, minute] = time.split(':').map(Number);
  const total = hour * MINUTES_PER_HOUR + minute + minutes;
  const parts = [Math.floor(total / MINUTES_PER_HOUR), total % MINUTES_PER_HOUR];
  return parts[0] > 23 ? '' : parts.map((part) => String(part).padStart(2, '0')).join(':');
}

/** Opens a time to families. Mounted only while it is open. */
export function CreateSlotModal({ onClose }: { onClose: () => void }): JSX.Element {
  const t = useTranslations('appointments');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const { form, submit, create, isOwn, suggestEnd, today } = useSlotForm(onClose);
  const { register, formState } = form;
  const { errors, isDirty } = formState;

  return (
    <Modal
      open
      title={t('newSlot')}
      onClose={onClose}
      dismissible={!isDirty}
      isBusy={create.isPending}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-4">
        {!isOwn && (
          <HostField error={errors.staffUserId?.message} field={register('staffUserId')} />
        )}
        <FormField label={tFields('day')} error={errors.day?.message}>
          <Input required type="date" min={today} {...register('day')} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={tFields('start')} error={errors.start?.message}>
            <Input
              required
              type="time"
              {...register('start', { onChange: ({ target }) => suggestEnd(target.value) })}
            />
          </FormField>
          <FormField label={tFields('end')} error={errors.end?.message}>
            <Input required type="time" {...register('end')} />
          </FormField>
        </div>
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
            {create.isPending ? tCommon('saving') : t('createSlot')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function HostField({
  error,
  field,
}: {
  error?: string;
  field: UseFormRegisterReturn;
}): JSX.Element {
  const t = useTranslations('appointments');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const hosts = useAppointmentHosts();
  if (hosts.isError) return <ErrorRetry message={t('teamNotLoaded')} onRetry={hosts.refetch} />;
  return (
    <FormField label={t('withWhom')} error={error}>
      <select required className={SELECT_CLASS} {...field}>
        <option value="">{hosts.isLoading ? tCommon('loading') : t('choosePerson')}</option>
        {hosts.data?.map((host) => (
          <option key={host.id} value={host.id}>
            {t('nameAndRole', { name: fullName(host), role: roleName(host, tFields) })}
          </option>
        ))}
      </select>
    </FormField>
  );
}
