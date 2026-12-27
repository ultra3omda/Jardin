import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, FormSheet, Text, haptic } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import {
  JOURNAL_KEY,
  changesTo,
  textsOf,
  useJournalEntry,
  writeDailyLog,
  type DailyLogEntry,
  type JournalTexts,
} from '@/lib/api/journal';
import { formatLongDay, isCalendarDay } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import { listOf } from '@/lib/i18n/punctuation';
import { UsualAnswers, storedOf, wordsOf } from './journal-answers';
import { PhotoField } from './journal-photo-field';

interface JournalComposerProps {
  visible: boolean;
  /** The entry to correct. Left out, the form writes about the child and the day chosen in it. */
  entry?: DailyLogEntry;
  /** The day proposed for a new entry. */
  day?: string;
  /** Receives the day of the entry: the screen goes there, else it would seem not to be saved. */
  onSaved?: (day: string) => void;
  onClose: () => void;
}

/** One entry of the journal, to add or to correct. */
export function JournalComposer({
  visible,
  entry,
  day = '',
  onSaved,
  onClose,
}: JournalComposerProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [studentId, setStudentId] = useState(entry?.studentId ?? '');
  const [date, setDate] = useState(entry?.date ?? day);
  // Only what is typed here, so that it stays when the entry of the child arrives.
  const [typed, setTyped] = useState<Partial<JournalTexts>>({});
  const [isSendingPhoto, setSendingPhoto] = useState(false);
  const [errors, setErrors] = useState<{ studentId?: string; date?: string; content?: string }>({});

  // There is one entry a day: the one the child already has is completed.
  const existing = useJournalEntry(
    { studentId, date },
    { enabled: !entry && !!studentId && isCalendarDay(date) },
  );
  const stored = entry ?? existing.data;
  const texts = { ...textsOf(stored), ...typed };
  const change = (field: keyof JournalTexts) => (text: string) =>
    setTyped((known) => ({ ...known, [field]: text }));

  const saving = useMutation({
    mutationFn: writeDailyLog,
    onSuccess: async (_saved, writing) => {
      await queryClient.invalidateQueries({ queryKey: JOURNAL_KEY });
      haptic('success');
      onSaved?.(writing.date);
      onClose();
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  function submit() {
    const changes = changesTo(stored, typed);
    const isEmpty = !stored && Object.keys(changes).length === 0;
    const found = {
      studentId: studentId ? undefined : t('fields.needed.student'),
      date: isCalendarDay(date) ? undefined : t('fields.writeDate'),
      content: isEmpty ? t('journal.somethingNeeded') : undefined,
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    send({ entryId: stored?.id, studentId, date, changes });
  }

  const failure = saving.error && t('journal.notSaved', { reason: saving.error.message });
  return (
    <FormSheet
      visible={visible}
      title={entry ? t('journal.editEntry') : t('journal.addEntry')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <Footer
          failure={errors.content ?? failure}
          isSaving={saving.isPending}
          isWaiting={isSendingPhoto}
          onCancel={onClose}
          onSave={submit}
        />
      }
    >
      {entry ? (
        <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
          {listOf([entry.studentName, formatLongDay(entry.date)])}
        </Text>
      ) : (
        <WhoAndWhen
          studentId={studentId}
          onStudent={setStudentId}
          date={date}
          onDate={setDate}
          errors={errors}
          completing={stored?.studentName}
        />
      )}
      <JournalFields texts={texts} onChange={change} />
      <PhotoField
        address={texts.photoUrl}
        onChange={change('photoUrl')}
        isSending={isSendingPhoto}
        onSending={setSendingPhoto}
      />
    </FormSheet>
  );
}

interface FooterProps {
  failure?: string | null;
  isSaving: boolean;
  /** A photo is on its way: saving now would leave it out. */
  isWaiting: boolean;
  onCancel: () => void;
  onSave: () => void;
}

/** Why it is not saved, then the way out and the one filled button of the sheet. */
function Footer({ failure, isSaving, isWaiting, onCancel, onSave }: FooterProps) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 8 }}>
      <ErrorText text={failure} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button
            label={t('common.cancel')}
            variant="secondary"
            onPress={onCancel}
            disabled={isSaving}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={t('common.save')}
            onPress={onSave}
            loading={isSaving}
            disabled={isWaiting}
          />
        </View>
      </View>
    </View>
  );
}

interface WhoAndWhenProps {
  studentId: string;
  onStudent: (studentId: string) => void;
  date: string;
  onDate: (date: string) => void;
  errors: { studentId?: string; date?: string };
  /** The child who already has an entry that day: it is completed, and the form says so. */
  completing?: string;
}

/** A new entry: the child it is about, and the day. */
function WhoAndWhen({ studentId, onStudent, date, onDate, errors, completing }: WhoAndWhenProps) {
  const { t } = useTranslation();
  return (
    <>
      <StudentPicker required value={studentId} onChange={onStudent} error={errors.studentId} />
      <FormField
        label={t('fields.date')}
        required
        value={date}
        onChangeText={onDate}
        error={errors.date}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      {completing ? (
        <Text
          variant="hint"
          tone="muted"
          accessibilityLiveRegion="polite"
          style={{ marginBottom: 16 }}
        >
          {t('journal.completing', { name: completing })}
        </Text>
      ) : null}
    </>
  );
}

function ErrorText({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <Text variant="hint" tone="negative" accessibilityRole="alert">
      {text}
    </Text>
  );
}

function JournalFields({
  texts,
  onChange,
}: {
  texts: JournalTexts;
  onChange: (field: keyof JournalTexts) => (text: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <UsualAnswers field="mood" value={texts.mood} onChange={onChange('mood')} />
      <FormField
        label={t('journal.fields.meals')}
        value={wordsOf('meals', texts.meals)}
        onChangeText={(typed) => onChange('meals')(storedOf('meals', typed))}
      />
      <UsualAnswers
        field="meals"
        hasTitle={false}
        value={texts.meals}
        onChange={onChange('meals')}
      />
      <FormField
        label={t('journal.fields.nap')}
        value={wordsOf('nap', texts.nap)}
        onChangeText={(typed) => onChange('nap')(storedOf('nap', typed))}
      />
      <UsualAnswers field="nap" hasTitle={false} value={texts.nap} onChange={onChange('nap')} />
      <FormField
        label={t('journal.fields.bathroom')}
        value={texts.bathroom}
        onChangeText={onChange('bathroom')}
      />
      <FormField
        label={t('journal.fields.activities')}
        value={texts.activitiesNote}
        onChangeText={onChange('activitiesNote')}
        multiline
      />
      <FormField
        label={t('journal.fields.note')}
        value={texts.generalNote}
        onChangeText={onChange('generalNote')}
        multiline
        placeholder={t('journal.messageExample')}
      />
    </>
  );
}
