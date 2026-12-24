import { formatDateTimeIn, isoDateIn } from '@ecole-saas/shared';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { Button, ConfirmDialog, EmptyState, ErrorState, colors, radius } from '@klasso/ui-mobile';
import {
  ATTENDANCE_COLORS,
  useRollCall,
  type AttendanceSheet,
  type AttendanceStatus,
  type RollCallState,
  type SheetLine,
} from '@/lib/api/attendance';
import { DayField } from '@/components/school-life/day-field';
import { StatusChoice } from '@/components/school-life/status-choice';
import { LeaveQuestion } from '@/components/ui/leave-question';
import { WrittenText } from '@/components/ui/written-text';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import i18n, { currentLanguage } from '@/lib/i18n';

/**
 * Lot 2 — Pointage de présence d'une classe pour une date (admin + enseignant).
 * Par défaut tout le monde est « présent » : on ne marque que les autres.
 */
const STATUSES = Object.keys(ATTENDANCE_COLORS) as AttendanceStatus[];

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
        {sheet ? countsOf(rollCall, sheet) : ' '}
      </Text>

      <DayField
        day={date}
        latest={today}
        onDay={(day) => (unsavedCount > 0 ? setPendingDate(day) : moveTo(day))}
        disabled={isSaving}
      />

      <Sheet rollCall={rollCall} timeZone={timeZone} />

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

function countsOf({ statusOf }: RollCallState, { lines }: AttendanceSheet): string {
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

function Sheet({ rollCall, timeZone }: { rollCall: RollCallState; timeZone: string }) {
  const { t } = useTranslation();
  const { sheet, isLoading, reload, statusOf, mark } = rollCall;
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
        <PupilCard
          key={line.studentId}
          line={line}
          status={statusOf(line)}
          isSaving={isSaving}
          onMark={(status) => mark(line, status)}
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
      <Button label={t('rollCall.save')} onPress={save} loading={isSaving} />
    </View>
  );
}

function PupilCard({
  line,
  status,
  isSaving,
  onMark,
}: {
  line: SheetLine;
  status: AttendanceStatus;
  /** A mark made meanwhile would be lost: the sheet is replaced by what is stored. */
  isSaving: boolean;
  onMark: (status: AttendanceStatus) => void;
}) {
  const { t } = useTranslation();
  const name = `${line.lastName} ${line.firstName}`;
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 12,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>{name}</Text>
      {line.notes ? (
        <WrittenText style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>
          {line.notes}
        </WrittenText>
      ) : null}
      {line.recordedIn ? (
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 6 }}>
          {t('rollCall.markedIn', {
            status: t(`rollCall.status.${status}`),
            name: line.recordedIn.name,
            year: line.recordedIn.schoolYear,
          })}
        </Text>
      ) : (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={name}
          style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}
        >
          {STATUSES.map((value) => {
            const label = t(`rollCall.status.${value}`);
            return (
              <StatusChoice
                key={value}
                name={t('common.labelled', { label: name, value: label })}
                label={label}
                color={ATTENDANCE_COLORS[value]}
                isChosen={status === value}
                disabled={isSaving}
                onChoose={() => onMark(value)}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}
