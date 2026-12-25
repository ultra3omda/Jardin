import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FormField, FormSheet, Picker, colors } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { SheetFooter } from '@/components/ui/sheet-footer';
import {
  bookAppointment,
  slotTime,
  useAppointmentChange,
  type AppointmentSlot,
  type AppointmentType,
} from '@/lib/api/appointments';
import { useMyChildren } from '@/lib/api/parent';
import { useSchoolTimeZone } from '@/lib/api/school-day';

/** The same limit as the API. */
const MAX_NOTE_LENGTH = 500;

/** An appointment does not have to be about one of the children. */
const NO_CHILD = '';

interface BookingSheetProps {
  slot: AppointmentSlot;
  /** The reasons to choose from: at least one. */
  types: AppointmentType[];
  onClose: (isBooked: boolean) => void;
}

/** Asks for a time with somebody: why, about which child, and a word for them. */
export function BookingSheet({ slot, types, onClose }: BookingSheetProps) {
  const { t } = useTranslation();
  const children = useMyChildren();
  const [typeId, setTypeId] = useState(types[0]?.id ?? '');
  const [studentId, setStudentId] = useState(NO_CHILD);
  const [note, setNote] = useState('');
  const booking = useAppointmentChange(bookAppointment);
  const { day, hours } = slotTime(slot, useSchoolTimeZone());
  const name = slot.staffName ?? t('appointments.deletedAccount');

  const submit = () =>
    booking.mutate(
      {
        slotId: slot.id,
        typeId,
        studentId: studentId || undefined,
        note: note.trim() || undefined,
      },
      { onSuccess: () => onClose(true) },
    );

  return (
    <FormSheet
      visible
      title={t('appointments.bookTitle')}
      onClose={() => onClose(false)}
      isBusy={booking.isPending}
      footer={
        <SheetFooter
          submitLabel={t('appointments.book')}
          onSubmit={submit}
          onCancel={() => onClose(false)}
          saving={booking}
        />
      }
    >
      <Text style={{ fontSize: 15, lineHeight: 22, color: colors.ink[900], marginBottom: 14 }}>
        {t('appointments.bookWith', { name, day, hours })}
      </Text>
      <Picker
        label={t('appointments.reason')}
        value={typeId}
        onChange={setTypeId}
        options={types.map((type) => ({
          value: type.id,
          label: type.name,
          hint: t('appointments.minutes', { minutes: type.durationMin }),
        }))}
      />
      {children.isLoadingError ? (
        <View style={{ marginBottom: 14 }}>
          <Notice tone="info" text={t('appointments.childrenNotLoaded')} />
        </View>
      ) : (
        <Picker
          label={t('appointments.child')}
          value={studentId}
          onChange={setStudentId}
          options={[
            { value: NO_CHILD, label: t('appointments.noChild') },
            ...(children.data ?? []).map(({ id, firstName, lastName, className }) => ({
              value: id,
              label: `${firstName} ${lastName}`,
              hint: className ?? undefined,
            })),
          ]}
        />
      )}
      <FormField
        label={t('appointments.message')}
        multiline
        value={note}
        onChangeText={setNote}
        maxLength={MAX_NOTE_LENGTH}
        hint={t('appointments.messageHint', { name })}
      />
    </FormSheet>
  );
}
