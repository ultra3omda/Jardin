import { useState } from 'react';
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

const NO_CHILD = { value: '', label: 'Aucun en particulier' };

interface BookingSheetProps {
  slot: AppointmentSlot;
  /** The reasons to choose from: at least one. */
  types: AppointmentType[];
  onClose: (isBooked: boolean) => void;
}

/** Asks for a time with somebody: why, about which child, and a word for them. */
export function BookingSheet({ slot, types, onClose }: BookingSheetProps) {
  const children = useMyChildren();
  const [typeId, setTypeId] = useState(types[0]?.id ?? '');
  const [studentId, setStudentId] = useState(NO_CHILD.value);
  const [note, setNote] = useState('');
  const booking = useAppointmentChange(bookAppointment);
  const { day, hours } = slotTime(slot, useSchoolTimeZone());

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
      title="Réserver un rendez-vous"
      onClose={() => onClose(false)}
      footer={
        <SheetFooter
          submitLabel="Réserver"
          onSubmit={submit}
          onCancel={() => onClose(false)}
          saving={booking}
        />
      }
    >
      <Text style={{ fontSize: 15, lineHeight: 22, color: colors.ink[900], marginBottom: 14 }}>
        {`Avec ${slot.staffName}, ${day}, ${hours}.`}
      </Text>
      <Picker
        label="Motif"
        value={typeId}
        onChange={setTypeId}
        options={types.map(({ id, name, durationMin }) => ({
          value: id,
          label: name,
          hint: `${durationMin} min`,
        }))}
      />
      {children.isLoadingError ? (
        <View style={{ marginBottom: 14 }}>
          <Notice
            tone="info"
            text="La liste de vos enfants n'a pas pu être chargée : nommez l'enfant dans votre message."
          />
        </View>
      ) : (
        <Picker
          label="Enfant concerné (optionnel)"
          value={studentId}
          onChange={setStudentId}
          options={[
            NO_CHILD,
            ...(children.data ?? []).map(({ id, firstName, lastName, className }) => ({
              value: id,
              label: `${firstName} ${lastName}`,
              hint: className ?? undefined,
            })),
          ]}
        />
      )}
      <FormField
        label="Message (optionnel)"
        multiline
        value={note}
        onChangeText={setNote}
        maxLength={MAX_NOTE_LENGTH}
        hint={`Lu par ${slot.staffName} et par la direction.`}
      />
    </FormSheet>
  );
}
