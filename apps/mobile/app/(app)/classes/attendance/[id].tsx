import { formatDateTimeIn, isoDateIn } from '@ecole-saas/shared';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ConfirmDialog, EmptyState, ErrorState, Text, semantic } from '@klasso/ui-mobile';
import { RollCallRow, pupilName } from '@/components/attendance/roll-call-row';
import { SaveBar } from '@/components/attendance/save-bar';
import { StatusChoices } from '@/components/attendance/status-choices';
import { RowSkeletons } from '@/components/lists/row-skeletons';
import { DayField } from '@/components/school-life/day-field';
import { LeaveQuestion } from '@/components/ui/leave-question';
import {
  useRollCall,
  type AttendanceSheet,
  type AttendanceStatus,
  type RollCallState,
  type SheetLine,
} from '@/lib/api/attendance';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import i18n, { currentLanguage } from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { useTakesRollCall } from '@/lib/school/roll-call';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** A teacher's row (MASTER.md § 3). */
const ROW_HEIGHT = 56;

/**
 * The roll call of a class for a day. Whoever takes it marks the missing ones: the others are
 * there. The rest of the team reads what is recorded.
 */
export default function AttendanceScreen() {
  const { id: classId } = useLocalSearchParams<{ id: string }>();
  const timeZone = useSchoolTimeZone();
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [pendingDate, setPendingDate] = useState<string | null>(null);

  const today = isoDateIn(timeZone);
  const date = chosenDate ?? today;
  const rollCall = useRollCall(classId, date);
  const { sheet, unsavedCount, isSaving } = rollCall;
  const takesIt = useTakesRollCall();
  const statusOf = takesIt ? rollCall.statusOf : recordedStatus;
  const refreshControl = useRefreshControl(rollCall.reload);
  const hasPupils = sheet !== undefined && sheet.lines.length > 0;

  function moveTo(day: string) {
    setChosenDate(day);
    setPendingDate(null);
  }

  return (
    <View style={{ flex: 1, backgroundColor: semantic.page }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        // Not while it is being saved: what is read then may be the sheet of before the save.
        refreshControl={isSaving ? undefined : refreshControl}
      >
        <Head sheet={sheet} statusOf={statusOf} timeZone={timeZone} />

        <DayField
          day={date}
          latest={today}
          onDay={(day) => (unsavedCount > 0 ? setPendingDate(day) : moveTo(day))}
          disabled={isSaving}
        />

        <Sheet rollCall={rollCall} statusOf={statusOf} takesIt={takesIt} />
      </ScrollView>

      {takesIt && hasPupils ? (
        <SaveBar rollCall={rollCall} isRecorded={sheet.lastSaved !== null} />
      ) : null}

      <DayQuestion
        isAsked={pendingDate !== null}
        unsavedCount={unsavedCount}
        onLeave={() => pendingDate && moveTo(pendingDate)}
        onStay={() => setPendingDate(null)}
      />
      <LeaveQuestion isUnsaved={unsavedCount > 0} isSaving={isSaving} />
    </View>
  );
}

interface DayQuestionProps {
  isAsked: boolean;
  unsavedCount: number;
  onLeave: () => void;
  onStay: () => void;
}

/** Asked before another day replaces marks that are not saved. */
function DayQuestion({ isAsked, unsavedCount, onLeave, onStay }: DayQuestionProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      visible={isAsked}
      title={t('rollCall.leaveQuestion')}
      message={t('common.unsavedLost', { count: unsavedCount })}
      confirmLabel={t('rollCall.leave')}
      cancelLabel={t('common.stay')}
      destructive
      onConfirm={onLeave}
      onCancel={onStay}
    />
  );
}

type StatusOf = (line: SheetLine) => SheetLine['status'];

const recordedStatus: StatusOf = ({ status }) => status;

/** Those who are not simply there, each with the text that counts them. */
const EXCEPTIONS = [
  ['LATE', 'rollCall.lateCount'],
  ['ABSENT', 'rollCall.absentCount'],
  ['EXCUSED', 'rollCall.excusedCount'],
] as const satisfies readonly (readonly [AttendanceStatus, string])[];

/** "18 élèves · 16 présents, 1 retard, 1 absent": the class in one sentence. */
function countsOf({ lines }: AttendanceSheet, statusOf: StatusOf): string {
  const countOf = (status: AttendanceStatus) =>
    lines.filter((line) => statusOf(line) === status).length;
  const exceptions = EXCEPTIONS.filter(([status]) => countOf(status) > 0).map(([status, text]) =>
    i18n.t(text, { count: countOf(status) }),
  );
  return [
    i18n.t('students.count', { count: lines.length }),
    listOf([i18n.t('rollCall.presentCount', { count: countOf('PRESENT') }), ...exceptions]),
  ].join(' · ');
}

interface HeadProps {
  sheet: AttendanceSheet | undefined;
  statusOf: StatusOf;
  timeZone: string;
}

/** The class, how many are there, and what is stored of that day: all of it before the list. */
function Head({ sheet, statusOf, timeZone }: HeadProps) {
  const { t } = useTranslation();
  return (
    <View style={{ marginBottom: 16 }}>
      <Text variant="section" accessibilityRole="header">
        {sheet?.className ?? t('fields.class')}
      </Text>
      <Text variant="hint" tone="muted">
        {sheet ? countsOf(sheet, statusOf) : ' '}
      </Text>
      {sheet && sheet.lines.length > 0 ? (
        <Text variant="hint" tone="muted">
          {recordOf(sheet, timeZone)}
        </Text>
      ) : null}
    </View>
  );
}

/** What is stored of that day: nothing yet, who is not marked, who saved it last and when. */
function recordOf(sheet: AttendanceSheet, timeZone: string): string {
  const missing = sheet.lines.filter((line) => line.status === null).length;
  if (missing === sheet.lines.length) return i18n.t('rollCall.neverSaved');

  const sentences = missing > 0 ? [i18n.t('rollCall.notMarked', { number: missing })] : [];
  if (sheet.lastSaved) {
    const at = formatDateTimeIn(timeZone, new Date(sheet.lastSaved.at), currentLanguage());
    sentences.push(i18n.t('rollCall.lastSaved', { at, by: sheet.lastSaved.by }));
  }
  return sentences.join(' ');
}

interface SheetProps {
  rollCall: RollCallState;
  statusOf: StatusOf;
  /** Left to read only for the others. */
  takesIt: boolean;
}

function Sheet({ rollCall, statusOf, takesIt }: SheetProps) {
  const { t } = useTranslation();
  const { sheet, isLoading, reload, mark, isSaving } = rollCall;
  /** The pupil whose four statuses are open. */
  const [choosingFor, setChoosingFor] = useState<string | null>(null);

  if (isLoading) return <RowSkeletons rowHeight={ROW_HEIGHT} />;
  if (!sheet) {
    return <ErrorState message={t('rollCall.notLoaded')} onRetry={() => void reload()} />;
  }
  if (sheet.lines.length === 0) {
    return <EmptyState icon="people-outline" title={t('students.noneInClass')} />;
  }

  const chosen = sheet.lines.find(({ studentId }) => studentId === choosingFor);
  return (
    <View style={{ gap: 8 }}>
      {sheet.lines.map((line) => (
        <RollCallRow
          key={line.studentId}
          line={line}
          status={statusOf(line)}
          onMark={takesIt ? (status) => mark(line, status) : undefined}
          onChoices={takesIt ? () => setChoosingFor(line.studentId) : undefined}
          isSaving={isSaving}
        />
      ))}
      {chosen ? (
        <StatusChoices
          name={pupilName(chosen)}
          chosen={statusOf(chosen) ?? 'PRESENT'}
          onChoose={(status) => mark(chosen, status)}
          onClose={() => setChoosingFor(null)}
        />
      ) : null}
    </View>
  );
}
