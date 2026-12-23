import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  FormSheet,
  colors,
} from '@klasso/ui-mobile';
import {
  useGroupJournal,
  type Answers,
  type GroupChild,
  type GroupJournalState,
} from '@/lib/api/group-journal';
import { formatLongDay } from '@/lib/api/school-day';
import { UsualAnswers, wordsOf } from './journal-answers';
import { unsavedText } from './unsaved-text';

interface GroupJournalSheetProps {
  classId: string;
  day: string;
  onClose: () => void;
}

/** One line per child of a class, to write about all of them in one go. */
export function GroupJournalSheet({ classId, day, onClose }: GroupJournalSheetProps) {
  const group = useGroupJournal(classId, day, onClose);
  const [isLeaving, setLeaving] = useState(false);
  const { children, unsavedCount } = group;

  return (
    <FormSheet
      visible
      title="Remplir pour la classe"
      onClose={() => (unsavedCount > 0 ? setLeaving(true) : onClose())}
      footer={children.length > 0 ? <SaveBar group={group} /> : undefined}
    >
      <Text style={{ fontSize: 14, color: colors.ink[700], marginBottom: 14 }}>
        {formatLongDay(day)}
      </Text>
      <WholeSheet group={group} />
      <ConfirmDialog
        visible={isLeaving}
        title="Fermer sans enregistrer le journal ?"
        message={`${unsavedText(unsavedCount)} : elles seront perdues.`}
        confirmLabel="Fermer sans enregistrer"
        cancelLabel="Rester"
        destructive
        onConfirm={onClose}
        onCancel={() => setLeaving(false)}
      />
    </FormSheet>
  );
}

function WholeSheet({ group }: { group: GroupJournalState }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { children, isLoading, hasFailed, reload } = group;

  if (isLoading) return <ActivityIndicator color={colors.ambre[500]} style={{ margin: 24 }} />;
  if (hasFailed) {
    return <ErrorState message="Cette classe n'a pas pu être chargée." onRetry={reload} />;
  }
  if (children.length === 0) {
    return <EmptyState icon="people-outline" title="Aucun élève dans cette classe" />;
  }

  return (
    <View>
      <WholeClass group={group} />
      {children.map((child) => (
        <ChildLine
          key={child.studentId}
          child={child}
          isOpen={child.studentId === openId}
          onToggle={() => setOpenId(child.studentId === openId ? null : child.studentId)}
          group={group}
        />
      ))}
    </View>
  );
}

function SaveBar({ group }: { group: GroupJournalState }) {
  const { children, unsavedCount, isSaving, saveError, save } = group;
  const written = children.filter((child) => child.hasEntry).length;
  const have = written > 1 ? 'enfants' : 'enfant';
  return (
    <View style={{ gap: 10 }}>
      {saveError ? (
        <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.danger }}>
          Le journal n'est pas enregistré. {saveError.message}
        </Text>
      ) : null}
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: colors.ink[500] }}>
        {written} {have} sur {children.length} {written > 1 ? 'ont' : 'a'} une entrée.{' '}
        {unsavedCount > 0 ? `${unsavedText(unsavedCount)}.` : 'Tout est enregistré.'}
      </Text>
      <Button
        label="Enregistrer le journal"
        onPress={save}
        loading={isSaving}
        disabled={unsavedCount === 0}
      />
    </View>
  );
}

/** The same answers for everyone; the mood is the affair of each child. */
function WholeClass({ group: { fillEmpty, isSaving } }: { group: GroupJournalState }) {
  const [answers, setAnswers] = useState<Answers>({});
  const whom = 'toute la classe';
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 16 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginBottom: 10 }}
      >
        Toute la classe
      </Text>
      <UsualAnswers
        field="meals"
        of={whom}
        value={answers.meals ?? ''}
        onChange={(meals) => setAnswers({ ...answers, meals })}
      />
      <UsualAnswers
        field="nap"
        of={whom}
        value={answers.nap ?? ''}
        onChange={(nap) => setAnswers({ ...answers, nap })}
      />
      <FormField
        label="Activités de la classe"
        value={answers.activitiesNote ?? ''}
        onChangeText={(activitiesNote) => setAnswers({ ...answers, activitiesNote })}
      />
      <Button
        label="Remplir les cases vides"
        variant="secondary"
        disabled={isSaving}
        onPress={() => fillEmpty(answers)}
      />
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 8 }}>
        Ce qui est déjà rempli ne change pas, et les absents sont laissés de côté.
      </Text>
    </View>
  );
}

function summaryOf({ answers: { meals, nap, mood, activitiesNote } }: GroupChild): string {
  const answers = [wordsOf('meals', meals), wordsOf('nap', nap), wordsOf('mood', mood)];
  const said = [...answers, activitiesNote].filter((text) => text.trim());
  return said.length > 0 ? said.join(', ') : 'Rien de noté';
}

/** What is written about a child; tapping the line opens the answers to change. */
function ChildLine({
  child,
  isOpen,
  onToggle,
  group: { answer, isSaving },
}: {
  child: GroupChild;
  isOpen: boolean;
  onToggle: () => void;
  group: GroupJournalState;
}) {
  const { studentId, name, isAbsent, answers } = child;
  const summary = summaryOf(child);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${name}${isAbsent ? ', absent' : ''}. ${summary}`}
        aria-expanded={isOpen}
        style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <View style={{ flex: 1, paddingVertical: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>
            {name}
            {isAbsent ? ' (absent)' : ''}
          </Text>
          <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>{summary}</Text>
        </View>
        <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.ink[500]} />
      </Pressable>
      {isOpen ? (
        <View style={{ paddingTop: 4 }}>
          {(['meals', 'nap', 'mood'] as const).map((field) => (
            <UsualAnswers
              key={field}
              field={field}
              of={name}
              value={answers[field]}
              disabled={isSaving}
              onChange={(text) => answer(studentId, field, text)}
            />
          ))}
          <FormField
            label={`Activités : ${name}`}
            value={answers.activitiesNote}
            editable={!isSaving}
            onChangeText={(text) => answer(studentId, 'activitiesNote', text)}
          />
        </View>
      ) : null}
    </View>
  );
}
