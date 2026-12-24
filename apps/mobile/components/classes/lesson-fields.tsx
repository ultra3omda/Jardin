import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, Picker } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { useAuthStore } from '@/lib/auth/store';
import { WEEK_DAYS, dayName } from '@/lib/school/week-days';
import { SubjectPicker, TeacherPicker } from './class-choices';
import type { useNewLesson } from './use-new-lesson';

const MAX_SUBJECT_LENGTH = 80;
const MAX_ROOM_LENGTH = 50;

/** The fields of a new lesson. A room that is taken can be shared, once somebody says so. */
export function LessonFields({ lesson }: { lesson: ReturnType<typeof useNewLesson> }) {
  const { t } = useTranslation();
  const { values, errors, set } = lesson;
  // A nursery has activities rather than subjects: they are written as the school calls them.
  const isKindergarten = useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');

  return (
    <>
      <Picker
        label={t('fields.day')}
        required
        value={values.day}
        onChange={(day) => set('day', day)}
        options={WEEK_DAYS.map((day) => ({ value: String(day), label: dayName(day) }))}
      />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <TimeField
          label={t('schedule.start')}
          value={values.start}
          onChangeText={(start) => set('start', start)}
          error={errors.start}
          placeholder="08:00"
        />
        <TimeField
          label={t('schedule.end')}
          value={values.end}
          onChangeText={(end) => set('end', end)}
          error={errors.end}
          placeholder="09:00"
        />
      </View>
      {isKindergarten ? (
        <FormField
          label={t('schedule.activity')}
          required
          value={values.subject}
          onChangeText={(subject) => set('subject', subject)}
          error={errors.subject}
          maxLength={MAX_SUBJECT_LENGTH}
          placeholder={t('schedule.activityExample')}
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
        nothing={t('schedule.nobodyYet')}
      />
      <FormField
        label={t('schedule.room')}
        value={values.room}
        onChangeText={(room) => set('room', room)}
        maxLength={MAX_ROOM_LENGTH}
        placeholder={t('schedule.roomExample')}
      />
      <Refusal error={lesson.refusal} />
      {lesson.isRoomTaken ? (
        <View style={{ marginTop: 12 }}>
          <Button
            label={t('schedule.shareRoom')}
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
