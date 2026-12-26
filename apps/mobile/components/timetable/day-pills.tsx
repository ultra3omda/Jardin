import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Choice, Text, haptic, semantic, useTheme, useUiTexts } from '@klasso/ui-mobile';
import { dayName } from '@/lib/school/week-days';

interface DayPillsProps {
  /** The days of the week to choose from, 1 being Monday. */
  days: readonly number[];
  chosen: number;
  /** The day it is at the school, when it is one of them. */
  today: number;
  onChoose: (day: number) => void;
}

const DOT = 6;

/**
 * The days of the week, side by side: one is read at a time on a phone. The day chosen is on the
 * soft colour of the school; today is written in the colour that acts, with a dot under it.
 */
export function DayPills({ days, chosen, today, onChoose }: DayPillsProps) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4 }}>
      {days.map((day) => (
        <DayPill
          key={day}
          day={day}
          isChosen={day === chosen}
          isToday={day === today}
          onChoose={() => onChoose(day)}
        />
      ))}
    </View>
  );
}

interface DayPillProps {
  day: number;
  isChosen: boolean;
  isToday: boolean;
  onChoose: () => void;
}

function DayPill({ day, isChosen, isToday, onChoose }: DayPillProps) {
  const { t } = useTranslation();
  const { shortDays } = useUiTexts();
  const theme = useTheme();
  const name = dayName(day);
  return (
    <Choice
      role="tab"
      isChosen={isChosen}
      onPress={() => {
        if (!isChosen) haptic('selection');
        onChoose();
      }}
      accessibilityLabel={
        isToday ? t('common.labelled', { label: name, value: t('common.today') }) : name
      }
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        minHeight: TOUCH_TARGET_PX.mobile,
        paddingVertical: 6,
        borderRadius: RADIUS_PX.control,
        borderWidth: 1,
        borderColor: isChosen ? theme.primaryTint : semantic.hairline,
        backgroundColor: isChosen ? theme.primaryTint : semantic.card,
      }}
    >
      <Text variant="hintStrong" tone={isToday ? 'action' : isChosen ? 'default' : 'muted'}>
        {shortDays[day - 1] ?? '—'}
      </Text>
      <View
        style={{
          width: DOT,
          height: DOT,
          borderRadius: RADIUS_PX.pill,
          backgroundColor: isToday ? theme.primary : 'transparent',
        }}
      />
    </Choice>
  );
}
