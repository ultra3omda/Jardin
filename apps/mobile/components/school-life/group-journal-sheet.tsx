import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  FormSheet,
  Icon,
  Skeleton,
  Tap,
  Text,
  haptic,
  semantic,
  useDelayedFlag,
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

/** The line of a child: what an educator presses with one hand (MASTER.md § 3). */
const LINE_HEIGHT = 56;

/** One line per child of a class, to write about all of them in one go. */
export function GroupJournalSheet({ classId, day, onClose }: GroupJournalSheetProps) {
  const { t } = useTranslation();
  const group = useGroupJournal(classId, day, () => {
    haptic('success');
    onClose();
  });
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
      <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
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

  if (isLoading) return <Waiting />;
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

const WAITING = [0, 1, 2, 3];

/** While the class is read: the lines of its children. Nothing for a wait too short to be seen. */
function Waiting() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16 }}
    >
      {WAITING.map((line) => (
        <Skeleton key={line} height={LINE_HEIGHT} shape="block" />
      ))}
    </View>
  );
}

function SaveBar({ group }: { group: GroupJournalState }) {
  const { t } = useTranslation();
  const { children, unsavedCount, isSaving, saveError, save } = group;
  const written = children.filter((child) => child.hasEntry).length;
  return (
    <View style={{ gap: 8 }}>
      {saveError ? (
        <Text variant="hint" tone="negative" accessibilityRole="alert">
          {t('journal.groupNotSaved', { reason: saveError.message })}
        </Text>
      ) : null}
      <Text variant="hint" tone="muted" accessibilityLiveRegion="polite">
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
    <View style={{ borderBottomWidth: 1, borderBottomColor: semantic.hairline, paddingBottom: 16 }}>
      <Text variant="cardTitle" accessibilityRole="header" style={{ marginBottom: 12 }}>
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
        onPress={() => {
          haptic('selection');
          fillEmpty(answers);
        }}
      />
      <Text variant="hint" tone="muted" style={{ marginTop: 8 }}>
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
interface ChildLineProps {
  child: GroupChild;
  isOpen: boolean;
  onToggle: () => void;
  group: GroupJournalState;
}

function ChildLine({ child, isOpen, onToggle, group }: ChildLineProps) {
  const { t } = useTranslation();
  const { name, isAbsent } = child;
  const title = isAbsent ? t('journal.absentChild', { name }) : name;
  const summary = summaryOf(child);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: semantic.hairline }}>
      <Tap
        onPress={onToggle}
        accessibilityLabel={`${title}. ${summary}`}
        aria-expanded={isOpen}
        style={{ minHeight: LINE_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Text variant="cardTitle">{title}</Text>
          <Text variant="hint" tone="muted">
            {summary}
          </Text>
        </View>
        <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} tone="muted" />
      </Tap>
      {isOpen ? <ChildAnswers child={child} group={group} /> : null}
    </View>
  );
}

/** The answers about one child, once their line is opened. */
function ChildAnswers({
  child: { studentId, name, answers },
  group: { answer, isSaving },
}: Pick<ChildLineProps, 'child' | 'group'>) {
  const { t } = useTranslation();
  return (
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
  );
}
