import { formatDateTimeIn, isoDateIn } from '@ecole-saas/shared';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { Button, ConfirmDialog, EmptyState, ErrorState, colors } from '@klasso/ui-mobile';
import {
  useRollCall,
  type AttendanceSheet,
  type RollCallState,
  type SheetLine,
} from '@/lib/api/attendance';
import { DayField } from '@/components/school-life/day-field';
import { RollCallLine } from '@/components/school-life/roll-call-line';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import i18n, { currentLanguage } from '@/lib/i18n';
import { useTakesRollCall } from '@/lib/school/roll-call';

/**
 * The roll call of a class for a day. Whoever takes it marks the missing ones: the others are
 * there. The rest of the team reads what is recorded.
 */
export default function AttendanceScreen() {
  const { t } = useTranslation();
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

  function moveTo(day: string) {
    setChosenDate(day);
    setPendingDate(null);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
    >
      <Text style={{ fontSize: 20, fontWeight: '700', color: colors.ink[900] }}>
        {sheet?.className ?? t('fields.class')}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 16 }}>
        {sheet ? countsOf(sheet, statusOf) : ' '}
      </Text>

      <DayField
        day={date}
        latest={today}
        onDay={(day) => (unsavedCount > 0 ? setPendingDate(day) : moveTo(day))}
        disabled={isSaving}
      />

      <Sheet rollCall={rollCall} statusOf={statusOf} takesIt={takesIt} timeZone={timeZone} />

      <ConfirmDialog
        visible={pendingDate !== null}
        title={t('rollCall.leaveQuestion')}
        message={t('common.unsavedLost', { count: unsavedCount })}
        confirmLabel={t('rollCall.leave')}
        cancelLabel={t('common.stay')}
        destructive
        onConfirm={() => pendingDate && moveTo(pendingDate)}
        onCancel={() => setPendingDate(null)}
      />
      <LeaveQuestion isUnsaved={unsavedCount > 0} isSaving={isSaving} />
    </ScrollView>
  );
}

type StatusOf = (line: SheetLine) => SheetLine['status'];

const recordedStatus: StatusOf = ({ status }) => status;

function countsOf({ lines }: AttendanceSheet, statusOf: StatusOf): string {
  const present = lines.filter((line) => statusOf(line) === 'PRESENT').length;
  return [
    i18n.t('students.count', { count: lines.length }),
    i18n.t('rollCall.presentCount', { count: present }),
  ].join(' · ');
}

/** Says at any moment whether what is on the screen is stored. */
function stateOf(sheet: AttendanceSheet, unsavedCount: number, timeZone: string): string {
  const missing = sheet.lines.filter((line) => line.status === null).length;
  if (missing === sheet.lines.length) return i18n.t('rollCall.neverSaved');

  const sentences = missing > 0 ? [i18n.t('rollCall.notMarked', { number: missing })] : [];
  if (unsavedCount > 0) sentences.push(i18n.t('common.unsaved', { count: unsavedCount }));
  else if (sheet.lastSaved) {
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
  timeZone: string;
}

function Sheet({ rollCall, statusOf, takesIt, timeZone }: SheetProps) {
  const { t } = useTranslation();
  const { sheet, isLoading, reload, mark } = rollCall;
  const { unsavedCount, save, isSaving, saveError } = rollCall;

  if (isLoading) return <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />;
  if (!sheet) {
    return <ErrorState message={t('rollCall.notLoaded')} onRetry={() => void reload()} />;
  }
  if (sheet.lines.length === 0) {
    return <EmptyState icon="people-outline" title={t('students.noneInClass')} />;
  }

  return (
    <View style={{ marginTop: 8 }}>
      {sheet.lines.map((line) => (
        <RollCallLine
          key={line.studentId}
          line={line}
          status={statusOf(line)}
          onMark={takesIt ? (status) => mark(line, status) : undefined}
          isSaving={isSaving}
        />
      ))}

      {saveError ? (
        <Text
          accessibilityRole="alert"
          style={{ color: colors.danger, fontWeight: '600', marginVertical: 8 }}
        >
          {t('rollCall.notSaved', { reason: saveError.message })}
        </Text>
      ) : null}
      <Text
        accessibilityLiveRegion="polite"
        style={{ color: colors.ink[500], fontSize: 13, marginBottom: 12 }}
      >
        {stateOf(sheet, unsavedCount, timeZone)}
      </Text>
      {takesIt ? <Button label={t('rollCall.save')} onPress={save} loading={isSaving} /> : null}
    </View>
  );
}
