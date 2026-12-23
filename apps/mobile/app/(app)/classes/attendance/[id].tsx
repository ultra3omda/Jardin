import { formatDateTimeIn, isoDateIn } from '@ecole-saas/shared';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { Button, ConfirmDialog, EmptyState, ErrorState, colors, radius } from '@klasso/ui-mobile';
import {
  useRollCall,
  type AttendanceSheet,
  type AttendanceStatus,
  type RollCallState,
  type SheetLine,
} from '@/lib/api/attendance';
import { DayField } from '@/components/school-life/day-field';
import { unsavedText } from '@/components/school-life/unsaved-text';
import { useSchoolTimeZone } from '@/lib/api/school-day';

/**
 * Lot 2 — Pointage de présence d'une classe pour une date (admin + enseignant).
 * Par défaut tout le monde est « présent » : on ne marque que les autres.
 */
const STATUSES: { value: AttendanceStatus; label: string; color: string }[] = [
  { value: 'PRESENT', label: 'Présent', color: colors.status.success500 },
  { value: 'ABSENT', label: 'Absent', color: colors.status.danger500 },
  { value: 'LATE', label: 'Retard', color: colors.ambre[600] },
  { value: 'EXCUSED', label: 'Excusé', color: colors.ink[500] },
];

export default function AttendanceScreen() {
  const { id: classId } = useLocalSearchParams<{ id: string }>();
  const timeZone = useSchoolTimeZone();
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [pendingDate, setPendingDate] = useState<string | null>(null);

  const date = chosenDate ?? isoDateIn(timeZone);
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
        {sheet?.className ?? 'Classe'}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 16 }}>
        {sheet ? countsOf(rollCall, sheet) : ' '}
      </Text>

      <DayField
        day={date}
        onDay={(day) => (unsavedCount > 0 ? setPendingDate(day) : moveTo(day))}
        disabled={isSaving}
      />

      <Sheet rollCall={rollCall} timeZone={timeZone} />

      <ConfirmDialog
        visible={pendingDate !== null}
        title="Changer sans enregistrer l'appel ?"
        message={`${unsavedText(unsavedCount)} : elles seront perdues.`}
        confirmLabel="Changer sans enregistrer"
        cancelLabel="Rester"
        destructive
        onConfirm={() => pendingDate && moveTo(pendingDate)}
        onCancel={() => setPendingDate(null)}
      />
    </ScrollView>
  );
}

function countsOf({ statusOf }: RollCallState, { lines }: AttendanceSheet): string {
  const present = lines.filter((line) => statusOf(line) === 'PRESENT').length;
  const plural = (count: number) => (count > 1 ? 's' : '');
  return `${lines.length} élève${plural(lines.length)} · ${present} présent${plural(present)}`;
}

/** Says at any moment whether what is on the screen is stored. */
function stateOf(sheet: AttendanceSheet, unsavedCount: number, timeZone: string): string {
  const missing = sheet.lines.filter((line) => line.status === null).length;
  if (missing === sheet.lines.length) return "L'appel n'a pas encore été enregistré.";

  const sentences = missing > 0 ? [`Élèves pas encore pointés : ${missing}.`] : [];
  if (unsavedCount > 0) sentences.push(`${unsavedText(unsavedCount)}.`);
  else if (sheet.lastSaved) {
    const at = formatDateTimeIn(timeZone, new Date(sheet.lastSaved.at), 'fr');
    sentences.push(`Dernier enregistrement : ${at}, par ${sheet.lastSaved.by}.`);
  }
  return sentences.join(' ');
}

function Sheet({ rollCall, timeZone }: { rollCall: RollCallState; timeZone: string }) {
  const { sheet, isLoading, reload, statusOf, mark } = rollCall;
  const { unsavedCount, save, isSaving, saveError } = rollCall;

  if (isLoading) return <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />;
  if (!sheet) {
    return (
      <ErrorState
        message="L'appel de cette classe n'a pas pu être chargé."
        onRetry={() => void reload()}
      />
    );
  }
  if (sheet.lines.length === 0) {
    return <EmptyState icon="people-outline" title="Aucun élève dans cette classe" />;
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
          style={{ color: colors.status.danger500, fontWeight: '600', marginVertical: 8 }}
        >
          L'appel n'est pas enregistré. {saveError.message}
        </Text>
      ) : null}
      <Text
        accessibilityLiveRegion="polite"
        style={{ color: colors.ink[500], fontSize: 13, marginBottom: 12 }}
      >
        {stateOf(sheet, unsavedCount, timeZone)}
      </Text>
      <Button label="Enregistrer l'appel" onPress={save} loading={isSaving} />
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
  const name = `${line.lastName} ${line.firstName}`;
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 12,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>{name}</Text>
      {line.notes ? (
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>{line.notes}</Text>
      ) : null}
      {line.recordedIn ? (
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 6 }}>
          {STATUSES.find(({ value }) => value === status)?.label}, pointé en {line.recordedIn.name}{' '}
          ({line.recordedIn.schoolYear})
        </Text>
      ) : (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
          {STATUSES.map(({ value, label, color }) => (
            <StatusChoice
              key={value}
              name={`${name} : ${label}`}
              label={label}
              color={color}
              isChosen={status === value}
              disabled={isSaving}
              onChoose={() => onMark(value)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function StatusChoice({
  name,
  label,
  color,
  isChosen,
  disabled,
  onChoose,
}: {
  /** What a screen reader says: the pupil and the status. */
  name: string;
  label: string;
  color: string;
  isChosen: boolean;
  disabled: boolean;
  onChoose: () => void;
}) {
  return (
    <Pressable
      onPress={onChoose}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={name}
      aria-checked={isChosen}
      style={{
        flex: 1,
        minHeight: 44,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isChosen ? color : colors.paper[50],
        borderWidth: 1,
        borderColor: isChosen ? color : colors.paper[100],
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: '700',
          color: isChosen ? colors.white : colors.ink[500],
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
