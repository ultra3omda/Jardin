import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, ConfirmDialog, EmptyState, colors } from '@klasso/ui-mobile';
import { LeaveQuestion } from '@/components/ui/leave-question';
import type { EvaluationWithGrades } from '@/lib/api/evaluations';
import { PROBLEM_TEXT, SUCCESS_TEXT } from '@/lib/grades/grade-tone';
import { pupilName, scoreText } from '@/lib/grades/marks';
import { useMarkEntry, type MarkEntryRow } from '@/lib/grades/use-mark-entry';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { MarkLine } from './mark-line';

const isUnsaved = ({ change, problem }: MarkEntryRow) => change !== null || problem !== null;
const namesOf = (rows: MarkEntryRow[]) => listOf(rows.map(({ pupil }) => pupilName(pupil)));

/** The marks of an evaluation, saved together with the button at the end of the list. */
export function MarkSheet({ sheet }: { sheet: EvaluationWithGrades }) {
  const { t } = useTranslation();
  const { evaluation, pupils, canEdit } = sheet;
  const { rows, type, removals, canSave, save, isSaving, hasSaved } = useMarkEntry(sheet);
  const [asksRemoval, setAsksRemoval] = useState(false);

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
    <View style={{ marginBottom: 16, gap: 2 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 19, fontWeight: '700', color: colors.ink[900] }}
      >
        {title}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500] }}>
        {className} · {subjectName} · {gradePeriodName}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500] }}>
        {t('marks.outOf', { scale: scoreText(maxScore) })} ·{' '}
        {t('students.count', { count: pupils.length })}
      </Text>
      {canEdit ? null : (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 8 }}>
          {isPeriodClosed ? t('marks.closedTerm') : t('marks.readOnly')}
        </Text>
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
  const style = { marginVertical: 8, fontWeight: '600' } as const;

  if (refused.length > 0) {
    return (
      <Text accessibilityRole="alert" style={{ ...style, color: PROBLEM_TEXT }}>
        {t('marks.refused', { count: refused.length, names: namesOf(refused) })}
      </Text>
    );
  }
  if (unsaved.length > 0) {
    return (
      <Text accessibilityLiveRegion="polite" style={{ ...style, color: colors.ink[700] }}>
        {t('marks.unsaved', { count: unsaved.length })}
      </Text>
    );
  }
  return hasSaved ? (
    <Text accessibilityLiveRegion="polite" style={{ ...style, color: SUCCESS_TEXT }}>
      ✓ {t('marks.saved')}
    </Text>
  ) : null;
}
