import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Platform, Pressable, Text, View } from 'react-native';

import { Button, FormField, FormSheet, colors, radius } from '@klasso/ui-mobile';
import { StudentPicker } from '@/components/students/student-picker';
import {
  JOURNAL_KEY,
  changesTo,
  pickAndUploadJournalPhoto,
  textsOf,
  useJournalEntry,
  writeDailyLog,
  type DailyLogEntry,
  type JournalTexts,
} from '@/lib/api/journal';
import { formatLongDay, isCalendarDay } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import { listOf } from '@/lib/i18n/punctuation';
import { FileRefused } from './file-refused';
import { UsualAnswers, storedOf, wordsOf } from './journal-answers';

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
        <View style={{ gap: 10 }}>
          <ErrorText text={errors.content ?? failure} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button
                label={t('common.cancel')}
                variant="secondary"
                onPress={onClose}
                disabled={saving.isPending}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t('common.save')}
                onPress={submit}
                loading={saving.isPending}
                disabled={isSendingPhoto}
              />
            </View>
          </View>
        </View>
      }
    >
      {entry ? (
        <Text style={{ fontSize: 14, color: colors.ink[700], marginBottom: 14 }}>
          {listOf([entry.studentName, formatLongDay(entry.date)])}
        </Text>
      ) : (
        <>
          <StudentPicker
            required
            value={studentId}
            onChange={setStudentId}
            error={errors.studentId}
          />
          <FormField
            label={t('fields.date')}
            required
            value={date}
            onChangeText={setDate}
            error={errors.date}
            placeholder={t('fields.dateFormat')}
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
          />
          {stored ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{ fontSize: 13, color: colors.ink[500], marginBottom: 14 }}
            >
              {t('journal.completing', { name: stored.studentName })}
            </Text>
          ) : null}
        </>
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

function ErrorText({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.danger }}>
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

function PhotoField({
  address,
  onChange,
  isSending,
  onSending,
}: {
  address: string;
  onChange: (address: string) => void;
  isSending: boolean;
  onSending: (isSending: boolean) => void;
}) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<string | null>(null);
  const isPhoneApp = Platform.OS !== 'web';

  async function attach() {
    setFailure(null);
    onSending(true);
    try {
      const sent = await pickAndUploadJournalPhoto();
      if (sent) onChange(sent);
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      onSending(false);
    }
  }

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700], marginBottom: 6 }}>
        {t('journal.photo')}
      </Text>
      {address ? (
        <>
          <Image
            source={{ uri: address }}
            style={{
              width: '100%',
              height: 160,
              borderRadius: radius.md,
              backgroundColor: colors.paper[100],
            }}
            resizeMode="cover"
          />
          <Pressable
            onPress={() => onChange('')}
            accessibilityRole="button"
            accessibilityLabel={t('journal.removePhoto')}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 13 }}>
              {t('journal.removePhoto')}
            </Text>
          </Pressable>
        </>
      ) : (
        <Pressable
          onPress={() => void attach()}
          disabled={isSending || isPhoneApp}
          accessibilityRole="button"
          accessibilityLabel={t('journal.addPhoto')}
          style={{
            minHeight: 44,
            justifyContent: 'center',
            borderRadius: radius.md,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.outline,
            alignItems: 'center',
            opacity: isPhoneApp ? 0.5 : 1,
          }}
        >
          <Text style={{ fontSize: 13, color: colors.ink[500], fontWeight: '600' }}>
            {isSending
              ? t('common.sending')
              : isPhoneApp
                ? t('common.onWebsite')
                : `📷 ${t('journal.choosePhoto')}`}
          </Text>
        </Pressable>
      )}
      <FileRefused reason={failure} />
    </View>
  );
}
