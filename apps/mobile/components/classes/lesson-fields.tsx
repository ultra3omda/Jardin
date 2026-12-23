import { View } from 'react-native';

import { Button, FormField, Picker } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { useAuthStore } from '@/lib/auth/store';
import { WEEK_DAYS } from '@/lib/school/week-days';
import { SubjectPicker, TeacherPicker } from './class-choices';
import type { useNewLesson } from './use-new-lesson';

const MAX_SUBJECT_LENGTH = 80;
const MAX_ROOM_LENGTH = 50;
const DAY_OPTIONS = WEEK_DAYS.map((label, index) => ({ value: String(index + 1), label }));

/** The fields of a new lesson. A room that is taken can be shared, once somebody says so. */
export function LessonFields({ lesson }: { lesson: ReturnType<typeof useNewLesson> }) {
  const { values, errors, set } = lesson;
  // A nursery has activities rather than subjects: they are written as the school calls them.
  const isKindergarten = useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');

  return (
    <>
      <Picker
        label="Jour"
        required
        value={values.day}
        onChange={(day) => set('day', day)}
        options={DAY_OPTIONS}
      />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <TimeField
          label="Début"
          value={values.start}
          onChangeText={(start) => set('start', start)}
          error={errors.start}
          placeholder="08:00"
        />
        <TimeField
          label="Fin"
          value={values.end}
          onChangeText={(end) => set('end', end)}
          error={errors.end}
          placeholder="09:00"
        />
      </View>
      {isKindergarten ? (
        <FormField
          label="Activité"
          required
          value={values.subject}
          onChangeText={(subject) => set('subject', subject)}
          error={errors.subject}
          maxLength={MAX_SUBJECT_LENGTH}
          placeholder="Motricité"
        />
      ) : (
        <SubjectPicker
          value={values.subject}
          onChange={(subject) => set('subject', subject)}
          error={errors.subject}
        />
      )}
      <TeacherPicker
        value={values.teacherUserId}
        onChange={(teacherUserId) => set('teacherUserId', teacherUserId)}
        nothing="Personne pour le moment"
      />
      <FormField
        label="Salle"
        value={values.room}
        onChangeText={(room) => set('room', room)}
        maxLength={MAX_ROOM_LENGTH}
        placeholder="Salle B (optionnel)"
      />
      <Refusal error={lesson.refusal} />
      {lesson.isRoomTaken ? (
        <View style={{ marginTop: 12 }}>
          <Button
            label="Partager la salle"
            variant="secondary"
            loading={lesson.isSending}
            onPress={() => lesson.submit(true)}
          />
        </View>
      ) : null}
    </>
  );
}

interface TimeFieldProps {
  label: string;
  value: string;
  onChangeText: (time: string) => void;
  error?: string;
  placeholder: string;
}

function TimeField(field: TimeFieldProps) {
  return (
    <View style={{ flex: 1 }}>
      <FormField {...field} required keyboardType="numbers-and-punctuation" />
    </View>
  );
}
