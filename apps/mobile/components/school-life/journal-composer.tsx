import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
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
import { UsualAnswers } from './journal-answers';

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
      studentId: studentId ? undefined : 'Élève requis',
      date: isCalendarDay(date) ? undefined : 'Écrivez la date ainsi : 2026-10-15',
      content: isEmpty ? "Notez au moins une chose sur la journée de l'enfant." : undefined,
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    send({ entryId: stored?.id, studentId, date, changes });
  }

  const failure = saving.error && `L'entrée n'est pas enregistrée. ${saving.error.message}`;
  return (
    <FormSheet
      visible={visible}
      title={entry ? "Modifier l'entrée" : 'Ajouter une entrée'}
      onClose={onClose}
      footer={
        <View style={{ gap: 10 }}>
          <ErrorText text={errors.content ?? failure} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button label="Annuler" variant="secondary" onPress={onClose} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Enregistrer"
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
          {entry.studentName}, {formatLongDay(entry.date)}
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
            label="Date"
            required
            value={date}
            onChangeText={setDate}
            error={errors.date}
            placeholder="AAAA-MM-JJ"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
          />
          {stored ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{ fontSize: 13, color: colors.ink[500], marginBottom: 14 }}
            >
              {stored.studentName} a déjà une entrée ce jour-là : vous la complétez.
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
    <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.status.danger500 }}>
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
  return (
    <>
      <UsualAnswers field="mood" value={texts.mood} onChange={onChange('mood')} />
      <FormField label="Repas" value={texts.meals} onChangeText={onChange('meals')} />
      <UsualAnswers
        field="meals"
        hasTitle={false}
        value={texts.meals}
        onChange={onChange('meals')}
      />
      <FormField label="Sieste" value={texts.nap} onChangeText={onChange('nap')} />
      <UsualAnswers field="nap" hasTitle={false} value={texts.nap} onChange={onChange('nap')} />
      <FormField label="Propreté" value={texts.bathroom} onChangeText={onChange('bathroom')} />
      <FormField
        label="Activités"
        value={texts.activitiesNote}
        onChangeText={onChange('activitiesNote')}
        multiline
      />
      <FormField
        label="Mot du jour"
        value={texts.generalNote}
        onChangeText={onChange('generalNote')}
        multiline
        placeholder="Message pour les parents…"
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
        Photo du jour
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
            accessibilityLabel="Retirer la photo"
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: colors.status.danger500, fontWeight: '600', fontSize: 13 }}>
              Retirer la photo
            </Text>
          </Pressable>
        </>
      ) : (
        <Pressable
          onPress={() => void attach()}
          disabled={isSending || isPhoneApp}
          accessibilityRole="button"
          accessibilityLabel="Ajouter une photo"
          style={{
            minHeight: 44,
            justifyContent: 'center',
            borderRadius: radius.md,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.ink[300],
            alignItems: 'center',
            opacity: isPhoneApp ? 0.5 : 1,
          }}
        >
          <Text style={{ fontSize: 13, color: colors.ink[500], fontWeight: '600' }}>
            {isSending
              ? 'Envoi…'
              : isPhoneApp
                ? 'Disponible sur le web'
                : '📷 Prendre / choisir une photo'}
          </Text>
        </Pressable>
      )}
      <ErrorText text={failure} />
    </View>
  );
}
