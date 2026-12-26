import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, View, type ViewStyle } from 'react-native';

import { StatusChip, Tap, Text, semantic, textVariants } from '@klasso/ui-mobile';
import { Initials } from '@/components/lists/initials';
import { WrittenText } from '@/components/ui/written-text';
import { ATTENDANCE_STATUSES, type AttendanceStatus, type SheetLine } from '@/lib/api/attendance';

interface RollCallRowProps {
  line: SheetLine;
  /** What is recorded, or only marked on the screen; `null` when nobody said anything yet. */
  status: AttendanceStatus | null;
  /** Left out for those who only read the sheet. */
  onMark?: (status: AttendanceStatus) => void;
  /** Opens the four statuses at once, for the one that is not the next. */
  onChoices?: () => void;
  /** A mark made meanwhile would be lost: the sheet is replaced by what is stored. */
  isSaving?: boolean;
}

/** A teacher's row (MASTER.md § 3): one line for a pupil, as high as a finger needs. */
const ROW_HEIGHT = 56;

const ROW: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  minHeight: ROW_HEIGHT,
  paddingStart: 12,
  paddingEnd: 4,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
  backgroundColor: semantic.card,
};

const NAME: ViewStyle = {
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  paddingVertical: 8,
  borderRadius: RADIUS_PX.control,
};

/** What a pupil's status becomes at a touch: present, late, absent, excused, and round again. */
export function statusAfter(status: AttendanceStatus | null): AttendanceStatus {
  const place = status ? ATTENDANCE_STATUSES.indexOf(status) : -1;
  return ATTENDANCE_STATUSES[(place + 1) % ATTENDANCE_STATUSES.length] ?? 'PRESENT';
}

export const pupilName = ({ firstName, lastName }: Pick<SheetLine, 'firstName' | 'lastName'>) =>
  `${firstName} ${lastName}`;

/** What ends a sentence, in the languages of the app. */
const ENDS_A_SENTENCE = /[.!?؟…]$/;

/**
 * What a screen reader adds after the name of a pupil: the note written under it, which the
 * short name of the button would hide, then what a touch does. Nothing the row does not show.
 */
function hintOf(notes: string | null, action: string): string {
  const note = notes?.trim();
  if (!note) return action;
  return `${ENDS_A_SENTENCE.test(note) ? note : `${note}.`} ${action}`;
}

/**
 * A pupil in the roll call of their class. Their status is a chip, and the chip is a button: a
 * touch moves it to the next status. A touch on the name, or a long press, opens the four.
 */
export function RollCallRow({ line, status, onMark, onChoices, isSaving }: RollCallRowProps) {
  const { t } = useTranslation();
  const name = pupilName(line);
  const isToMark = Boolean(onMark) && !line.recordedIn;
  const who = (
    <>
      <Initials firstName={line.firstName} lastName={line.lastName} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text>{name}</Text>
        <Aside line={line} status={status} />
      </View>
    </>
  );

  return (
    <View style={ROW}>
      {isToMark && onChoices ? (
        <Tap
          onPress={onChoices}
          disabled={isSaving}
          accessibilityLabel={name}
          accessibilityHint={hintOf(line.notes, t('rollCall.chooseStatus'))}
          style={NAME}
        >
          {who}
        </Tap>
      ) : (
        <View style={NAME}>{who}</View>
      )}
      {isToMark && onMark ? (
        <StatusButton
          name={name}
          status={status}
          onMark={onMark}
          onChoices={onChoices}
          disabled={isSaving}
        />
      ) : (
        <Recorded status={status} />
      )}
    </View>
  );
}

/** Under the name: where the pupil was marked when it was elsewhere, and what was noted. */
function Aside({ line, status }: Pick<RollCallRowProps, 'line' | 'status'>) {
  const { t } = useTranslation();
  const { recordedIn, notes } = line;
  return (
    <>
      {status && recordedIn ? (
        <Text variant="hint" tone="muted">
          {t('rollCall.markedIn', {
            status: t(`rollCall.status.${status}`),
            name: recordedIn.name,
            year: recordedIn.schoolYear,
          })}
        </Text>
      ) : null}
      {notes ? (
        <WrittenText style={[textVariants.hint, { color: semantic.textMuted }]}>
          {notes}
        </WrittenText>
      ) : null}
    </>
  );
}

interface StatusButtonProps {
  name: string;
  status: AttendanceStatus | null;
  onMark: (status: AttendanceStatus) => void;
  onChoices?: () => void;
  disabled?: boolean;
}

/** Wide enough for the longest of the four words: the names do not move when a chip changes. */
const BUTTON_WIDTH = 112;

const BUTTON: ViewStyle = {
  minWidth: BUTTON_WIDTH,
  alignItems: 'flex-end',
  justifyContent: 'center',
  paddingHorizontal: 8,
  borderRadius: RADIUS_PX.control,
};

const AT_THE_END: ViewStyle = { alignSelf: 'flex-end' };

function StatusButton({ name, status, onMark, onChoices, disabled }: StatusButtonProps) {
  const { t } = useTranslation();
  const shown = status ?? 'PRESENT';
  const next = statusAfter(status);
  const said = (value: AttendanceStatus) =>
    t('common.labelled', { label: name, value: t(`rollCall.status.${value}`) });

  function change() {
    onMark(next);
    // Android and a browser read the chip when it changes; an iPhone has to be told.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(said(next));
  }

  return (
    <Tap
      onPress={change}
      onLongPress={onChoices}
      disabled={disabled}
      feedback="selection"
      accessibilityLabel={said(shown)}
      accessibilityHint={t('rollCall.next', { status: t(`rollCall.status.${next}`) })}
      style={BUTTON}
    >
      <StatusChip
        domain="attendance"
        value={shown}
        label={t(`rollCall.status.${shown}`)}
        accessibilityLiveRegion="polite"
        style={AT_THE_END}
      />
    </Tap>
  );
}

/** For those who read the sheet, and for a pupil marked in another class. */
function Recorded({ status }: Pick<RollCallRowProps, 'status'>) {
  const { t } = useTranslation();
  return (
    <View style={{ paddingHorizontal: 8 }}>
      {status ? (
        <StatusChip
          domain="attendance"
          value={status}
          label={t(`rollCall.status.${status}`)}
          style={AT_THE_END}
        />
      ) : (
        <Text variant="hint" tone="muted">
          {t('rollCall.notMarkedYet')}
        </Text>
      )}
    </View>
  );
}
