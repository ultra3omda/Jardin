import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';
import { ATTENDANCE_COLORS, type AttendanceStatus, type SheetLine } from '@/lib/api/attendance';
import { StatusChip } from './status-chip';
import { StatusChoice } from './status-choice';

const STATUSES = Object.keys(ATTENDANCE_COLORS) as AttendanceStatus[];

interface RollCallLineProps {
  line: SheetLine;
  /** What is recorded, or only marked on the screen; `null` when nobody said anything yet. */
  status: AttendanceStatus | null;
  /** Left out for those who only read the sheet. */
  onMark?: (status: AttendanceStatus) => void;
  /** A mark made meanwhile would be lost: the sheet is replaced by what is stored. */
  isSaving?: boolean;
}

/** A pupil in the roll call of their class. */
export function RollCallLine({ line, status, onMark, isSaving }: RollCallLineProps) {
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
      {onMark && !line.recordedIn ? (
        <Choices name={name} chosen={status} onChoose={onMark} disabled={isSaving} />
      ) : (
        <Recorded status={status} recordedIn={line.recordedIn} />
      )}
    </View>
  );
}

interface ChoicesProps {
  name: string;
  chosen: AttendanceStatus | null;
  onChoose: (status: AttendanceStatus) => void;
  disabled?: boolean;
}

function Choices({ name, chosen, onChoose, disabled }: ChoicesProps) {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={name}
      style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}
    >
      {STATUSES.map((status) => {
        const label = t(`rollCall.status.${status}`);
        return (
          <StatusChoice
            key={status}
            name={t('common.labelled', { label: name, value: label })}
            label={label}
            color={ATTENDANCE_COLORS[status]}
            isChosen={chosen === status}
            disabled={disabled}
            onChoose={() => onChoose(status)}
          />
        );
      })}
    </View>
  );
}

function Recorded({
  status,
  recordedIn,
}: Pick<RollCallLineProps, 'status'> & Pick<SheetLine, 'recordedIn'>) {
  const { t } = useTranslation();
  if (status && !recordedIn) {
    return (
      <View style={{ marginTop: 6 }}>
        <StatusChip label={t(`rollCall.status.${status}`)} color={ATTENDANCE_COLORS[status]} />
      </View>
    );
  }
  return (
    <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 6 }}>
      {status && recordedIn
        ? t('rollCall.markedIn', {
            status: t(`rollCall.status.${status}`),
            name: recordedIn.name,
            year: recordedIn.schoolYear,
          })
        : t('rollCall.notMarkedYet')}
    </Text>
  );
}
