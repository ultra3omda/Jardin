import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ConfirmDialog, EmptyState, Icon, Notice, Text, haptic } from '@klasso/ui-mobile';
import { LeaveQuestion } from '@/components/ui/leave-question';
import type { EvaluationWithGrades } from '@/lib/api/evaluations';
import { pupilName, scoreText } from '@/lib/grades/marks';
import { useMarkEntry, type MarkEntryRow } from '@/lib/grades/use-mark-entry';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { MarkLine } from './mark-line';

const isUnsaved = ({ change, problem }: MarkEntryRow) => change !== null || problem !== null;
const namesOf = (rows: MarkEntryRow[]) => listOf(rows.map(({ pupil }) => pupilName(pupil)));

/** The hand is told that the marks are on record, as the sentence under them says. */
function useSavedPulse(hasSaved: boolean): void {
  useEffect(() => {
    if (hasSaved) haptic('success');
  }, [hasSaved]);
}

/** The marks of an evaluation, saved together with the button at the end of the list. */
export function MarkSheet({ sheet }: { sheet: EvaluationWithGrades }) {
  const { t } = useTranslation();
  const { evaluation, pupils, canEdit } = sheet;
  const { rows, type, removals, canSave, save, isSaving, hasSaved } = useMarkEntry(sheet);
  const [asksRemoval, setAsksRemoval] = useState(false);
  useSavedPulse(hasSaved);

  return (
    <View>
      <SheetHeader sheet={sheet} />
      {pupils.length === 0 ? (
        <EmptyState icon="people-outline" title={t('students.noneInClass')} />
      ) : null}
      {rows.map((row) => (
        <MarkLine
          key={row.pupil.id}
          row={row}
          maxScore={evaluation.maxScore}
          // A mark refused because the term was closed meanwhile stays in sight.
          canEdit={canEdit || isUnsaved(row)}
          onType={(text) => type(row.pupil.id, text)}
        />
      ))}
      <SaveStatus rows={rows} hasSaved={hasSaved} />
      {canEdit && pupils.length > 0 ? (
        <Button
          label={t('marks.save')}
          onPress={() => (removals.length > 0 ? setAsksRemoval(true) : save())}
          disabled={!canSave}
          loading={isSaving}
        />
      ) : null}
      <ConfirmDialog
        visible={asksRemoval}
        title={t('marks.removeQuestion', { count: removals.length })}
        message={removalText(removals, evaluation.maxScore)}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          setAsksRemoval(false);
          save();
        }}
        onCancel={() => setAsksRemoval(false)}
      />
      <LeaveQuestion isUnsaved={rows.some(isUnsaved)} isSaving={isSaving} />
    </View>
  );
}

function SheetHeader({ sheet: { evaluation, pupils, canEdit } }: { sheet: EvaluationWithGrades }) {
  const { t } = useTranslation();
  const { title, className, subjectName, gradePeriodName, maxScore, isPeriodClosed } = evaluation;
  return (
    <View style={{ marginBottom: 16 }}>
      <Text variant="section" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="hint" tone="muted">
        {className} · {subjectName} · {gradePeriodName}
      </Text>
      <Text variant="hint" tone="muted">
        {t('marks.outOf', { scale: scoreText(maxScore) })} ·{' '}
        {t('students.count', { count: pupils.length })}
      </Text>
      {/* The sheet is read and no longer written: the reason is said before the marks. */}
      {canEdit ? null : (
        <Notice role="neutral" style={{ marginTop: 12 }}>
          {isPeriodClosed ? t('marks.closedTerm') : t('marks.readOnly')}
        </Notice>
      )}
    </View>
  );
}

function removalText(removals: MarkEntryRow[], maxScore: number): string {
  const marks = removals.map(
    ({ pupil, saved }) => `${pupilName(pupil)} (${scoreText(saved ?? 0)}/${scoreText(maxScore)})`,
  );
  const leavers = removals.filter(({ pupil }) => pupil.leftClass);
  const sentences = [i18n.t('marks.removeText', { marks: listOf(marks) })];
  if (leavers.length) sentences.push(i18n.t('marks.removeLeavers', { names: namesOf(leavers) }));
  return sentences.join(' ');
}

/** What is not on record yet, by name as soon as something went wrong. */
function SaveStatus({ rows, hasSaved }: { rows: MarkEntryRow[]; hasSaved: boolean }) {
  const { t } = useTranslation();
  const unsaved = rows.filter(isUnsaved);
  const refused = unsaved.filter(({ message }) => message);
  const place = { marginVertical: 8 } as const;

  if (refused.length > 0) {
    return (
      <Text variant="hintStrong" tone="negative" accessibilityRole="alert" style={place}>
        {t('marks.refused', { count: refused.length, names: namesOf(refused) })}
      </Text>
    );
  }
  if (unsaved.length > 0) {
    return (
      <Text variant="hintStrong" accessibilityLiveRegion="polite" style={place}>
        {t('marks.unsaved', { count: unsaved.length })}
      </Text>
    );
  }
  if (!hasSaved) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, ...place }}>
      <Icon name="check" tone="positive" />
      <Text variant="hintStrong" tone="positive" accessibilityLiveRegion="polite">
        {t('marks.saved')}
      </Text>
    </View>
  );
}
