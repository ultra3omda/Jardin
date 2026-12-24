import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { UsualAnswers, wordsOf } from './journal-answers';

interface GroupJournalSheetProps {
  classId: string;
  day: string;
  onClose: () => void;
}

/** One line per child of a class, to write about all of them in one go. */
export function GroupJournalSheet({ classId, day, onClose }: GroupJournalSheetProps) {
  const { t } = useTranslation();
  const group = useGroupJournal(classId, day, onClose);
  const [isLeaving, setLeaving] = useState(false);
  const { children, unsavedCount } = group;

  return (
    <FormSheet
      visible
      title={t('journal.fill')}
      onClose={() => (unsavedCount > 0 ? setLeaving(true) : onClose())}
      isBusy={group.isSaving}
      hasOwnQuestion
      footer={children.length > 0 ? <SaveBar group={group} /> : undefined}
    >
      <Text style={{ fontSize: 14, color: colors.ink[700], marginBottom: 14 }}>
        {formatLongDay(day)}
      </Text>
      <WholeSheet group={group} />
      <ConfirmDialog
        visible={isLeaving}
        title={t('journal.closeQuestion')}
        message={t('common.unsavedLost', { count: unsavedCount })}
        confirmLabel={t('journal.closeUnsaved')}
        cancelLabel={t('common.stay')}
        destructive
        onConfirm={onClose}
        onCancel={() => setLeaving(false)}
      />
    </FormSheet>
  );
}

function WholeSheet({ group }: { group: GroupJournalState }) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  const { children, isLoading, hasFailed, reload } = group;

  if (isLoading) return <ActivityIndicator color={colors.ambre[500]} style={{ margin: 24 }} />;
  if (hasFailed) {
    return <ErrorState message={t('journal.classNotLoaded')} onRetry={reload} />;
  }
  if (children.length === 0) {
    return <EmptyState icon="people-outline" title={t('students.noneInClass')} />;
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
  const { t } = useTranslation();
  const { children, unsavedCount, isSaving, saveError, save } = group;
  const written = children.filter((child) => child.hasEntry).length;
  return (
    <View style={{ gap: 10 }}>
      {saveError ? (
        <Text accessibilityRole="alert" style={{ fontSize: 13, color: colors.danger }}>
          {t('journal.groupNotSaved', { reason: saveError.message })}
        </Text>
      ) : null}
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: colors.ink[500] }}>
        {t('journal.writtenOf', { count: written, total: children.length })}{' '}
        {unsavedCount > 0 ? t('common.unsaved', { count: unsavedCount }) : t('journal.allSaved')}
      </Text>
      <Button
        label={t('journal.save')}
        onPress={save}
        loading={isSaving}
        disabled={unsavedCount === 0}
      />
    </View>
  );
}

/** The same answers for everyone; the mood is the affair of each child. */
function WholeClass({ group: { fillEmpty, isSaving } }: { group: GroupJournalState }) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<Answers>({});
  const whom = t('journal.ofWholeClass');
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 16 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginBottom: 10 }}
      >
        {t('journal.wholeClass')}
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
        label={t('journal.classActivities')}
        value={answers.activitiesNote ?? ''}
        onChangeText={(activitiesNote) => setAnswers({ ...answers, activitiesNote })}
      />
      <Button
        label={t('journal.fillEmpty')}
        variant="secondary"
        disabled={isSaving}
        onPress={() => fillEmpty(answers)}
      />
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 8 }}>
        {t('journal.fillEmptyHint')}
      </Text>
    </View>
  );
}

function summaryOf({ answers: { meals, nap, mood, activitiesNote } }: GroupChild): string {
  const answers = [wordsOf('meals', meals), wordsOf('nap', nap), wordsOf('mood', mood)];
  const said = [...answers, activitiesNote].filter((text) => text.trim());
  return said.length > 0 ? listOf(said) : i18n.t('journal.nothingWritten');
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
  const { t } = useTranslation();
  const { studentId, name, isAbsent, answers } = child;
  const title = isAbsent ? t('journal.absentChild', { name }) : name;
  const summary = summaryOf(child);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${summary}`}
        aria-expanded={isOpen}
        style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <View style={{ flex: 1, paddingVertical: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>{title}</Text>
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
            label={t('common.labelled', { label: t('journal.fields.activities'), value: name })}
            value={answers.activitiesNote}
            editable={!isSaving}
            onChangeText={(text) => answer(studentId, 'activitiesNote', text)}
          />
        </View>
      ) : null}
    </View>
  );
}
