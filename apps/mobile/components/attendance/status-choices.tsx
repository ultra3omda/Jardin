import { RADIUS_PX, STATUS_SHAPE, statusRoleOf } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import {
  Choice,
  FormSheet,
  ICON_SIZE,
  Icon,
  Text,
  haptic,
  semantic,
  statusColors,
} from '@klasso/ui-mobile';
import { ATTENDANCE_STATUSES, type AttendanceStatus } from '@/lib/api/attendance';

interface StatusChoicesProps {
  /** The pupil the sheet is about. */
  name: string;
  chosen: AttendanceStatus;
  onChoose: (status: AttendanceStatus) => void;
  onClose: () => void;
}

/** A large button: nobody aims at it. */
const CHOICE_HEIGHT = 56;

const CHOICE: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  minHeight: CHOICE_HEIGHT,
  paddingHorizontal: 16,
  paddingVertical: 12,
  borderWidth: 1,
  borderRadius: RADIUS_PX.control,
};

/**
 * The four statuses of a pupil at once, in large buttons: for the one a touch on the chip would
 * only reach after the others. Choosing one marks the pupil and closes the sheet.
 */
export function StatusChoices({ name, chosen, onChoose, onClose }: StatusChoicesProps) {
  const { t } = useTranslation();

  function choose(status: AttendanceStatus) {
    if (status !== chosen) {
      haptic('selection');
      onChoose(status);
    }
    onClose();
  }

  return (
    <FormSheet visible title={name} onClose={onClose} hasOwnQuestion>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={name}
        style={{ gap: 8, paddingBottom: 16 }}
      >
        {ATTENDANCE_STATUSES.map((status) => {
          const label = t(`rollCall.status.${status}`);
          return (
            <StatusChoice
              key={status}
              status={status}
              label={label}
              name={t('common.labelled', { label: name, value: label })}
              isChosen={status === chosen}
              onChoose={() => choose(status)}
            />
          );
        })}
      </View>
    </FormSheet>
  );
}

interface StatusChoiceProps {
  status: AttendanceStatus;
  label: string;
  /** What a screen reader says: the pupil and the status. */
  name: string;
  isChosen: boolean;
  onChoose: () => void;
}

/** A status says itself by a shape, a word and a colour, chosen or not (MASTER.md § 4.2). */
function StatusChoice({ status, label, name, isChosen, onChoose }: StatusChoiceProps) {
  const role = statusRoleOf('attendance', status);
  const { fg, bg } = statusColors[role];
  return (
    <Choice
      role="radio"
      isChosen={isChosen}
      onPress={onChoose}
      accessibilityLabel={name}
      style={[
        CHOICE,
        {
          borderColor: isChosen ? fg : semantic.hairline,
          backgroundColor: isChosen ? bg : semantic.card,
        },
      ]}
    >
      <Icon name={STATUS_SHAPE[role]} size={ICON_SIZE.button} color={fg} />
      <Text variant="button" style={{ flex: 1, color: isChosen ? fg : semantic.text }}>
        {label}
      </Text>
    </Choice>
  );
}
