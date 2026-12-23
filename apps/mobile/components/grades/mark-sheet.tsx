import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, ConfirmDialog, EmptyState, colors } from '@klasso/ui-mobile';
import type { EvaluationWithGrades } from '@/lib/api/evaluations';
import { PROBLEM_TEXT, SUCCESS_TEXT } from '@/lib/grades/grade-tone';
import { pupilName, scoreText } from '@/lib/grades/marks';
import { useMarkEntry, type MarkEntryRow } from '@/lib/grades/use-mark-entry';
import { MarkLine } from './mark-line';

const CLOSED_TERM =
  'Cette période est clôturée : ses notes ne sont plus modifiables. La direction peut la rouvrir depuis le site.';
const READ_ONLY = 'Vous pouvez lire ces notes, sans les modifier.';

const isUnsaved = ({ change, problem }: MarkEntryRow) => change !== null || problem !== null;
const namesOf = (rows: MarkEntryRow[]) => rows.map(({ pupil }) => pupilName(pupil)).join(', ');

/** The marks of an evaluation, saved together with the button at the end of the list. */
export function MarkSheet({ sheet }: { sheet: EvaluationWithGrades }) {
  const { evaluation, pupils, canEdit } = sheet;
  const { rows, type, removals, canSave, save, isSaving, hasSaved } = useMarkEntry(sheet);
  const [asksRemoval, setAsksRemoval] = useState(false);

  return (
    <View>
      <SheetHeader sheet={sheet} />
      {pupils.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="Aucun élève"
          description="Aucun élève dans cette classe."
        />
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
          label="Enregistrer les notes"
          onPress={() => (removals.length > 0 ? setAsksRemoval(true) : save())}
          disabled={!canSave}
          loading={isSaving}
        />
      ) : null}
      <ConfirmDialog
        visible={asksRemoval}
        title={`Supprimer ${removals.length} note${removals.length > 1 ? 's' : ''} ?`}
        message={removalText(removals, evaluation.maxScore)}
        confirmLabel="Supprimer et enregistrer"
        destructive
        onConfirm={() => {
          setAsksRemoval(false);
          save();
        }}
        onCancel={() => setAsksRemoval(false)}
      />
    </View>
  );
}

function SheetHeader({ sheet: { evaluation, pupils, canEdit } }: { sheet: EvaluationWithGrades }) {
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
        Note sur {scoreText(maxScore)} · {pupils.length} élève{pupils.length > 1 ? 's' : ''}
      </Text>
      {canEdit ? null : (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 8 }}>
          {isPeriodClosed ? CLOSED_TERM : READ_ONLY}
        </Text>
      )}
    </View>
  );
}

function removalText(removals: MarkEntryRow[], maxScore: number): string {
  const marks = removals
    .map(
      ({ pupil, saved }) => `${pupilName(pupil)} (${scoreText(saved ?? 0)}/${scoreText(maxScore)})`,
    )
    .join(', ');
  const leavers = removals.filter(({ pupil }) => pupil.leftClass);
  const warning = leavers.length
    ? ` A quitté la classe et ne pourra plus recevoir de note : ${namesOf(leavers)}.`
    : '';
  return `Ne comptera plus dans la moyenne : ${marks}.${warning}`;
}

/** What is not on record yet, by name as soon as something went wrong. */
function SaveStatus({ rows, hasSaved }: { rows: MarkEntryRow[]; hasSaved: boolean }) {
  const unsaved = rows.filter(isUnsaved);
  const refused = unsaved.filter(({ message }) => message);
  const style = { marginVertical: 8, fontWeight: '600' } as const;

  if (refused.length > 0) {
    return (
      <Text accessibilityRole="alert" style={{ ...style, color: PROBLEM_TEXT }}>
        {refused.length > 1 ? 'Notes non enregistrées' : 'Note non enregistrée'} :{' '}
        {namesOf(refused)}.
      </Text>
    );
  }
  if (unsaved.length > 0) {
    return (
      <Text accessibilityLiveRegion="polite" style={{ ...style, color: colors.ink[700] }}>
        {unsaved.length > 1
          ? `${unsaved.length} notes ne sont pas encore enregistrées.`
          : "1 note n'est pas encore enregistrée."}
      </Text>
    );
  }
  return hasSaved ? (
    <Text accessibilityLiveRegion="polite" style={{ ...style, color: SUCCESS_TEXT }}>
      ✓ Notes enregistrées.
    </Text>
  ) : null;
}
