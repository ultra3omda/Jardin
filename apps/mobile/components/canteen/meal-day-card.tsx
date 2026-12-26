import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { Meal } from '@/lib/api/canteen';
import { asTitle } from '@/lib/i18n/punctuation';
import { dayName } from './day-name';
import { DishesToCheck } from './pupil-diet';

interface MealDayCardProps {
  day: string;
  isToday: boolean;
  /** The meal of the child on that day, if one was ever booked. */
  meal: Meal | undefined;
  /** While a change is on its way. */
  isBusy: boolean;
  /** Books the meal, or cancels it when it is booked. */
  onToggle: () => void;
  /** What is served, and what came of the last change. */
  children: ReactNode;
}

/** A day at the canteen, as a parent plans it. */
export function MealDayCard({ day, isToday, meal, isBusy, onToggle, children }: MealDayCardProps) {
  const { t } = useTranslation();
  const isBooked = meal?.status === 'RESERVED';
  const title = asTitle(dayName(day));
  return (
    <View
      style={{
        gap: 10,
        padding: 14,
        marginBottom: 10,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: isBooked ? colors.teal[100] : colors.line,
        backgroundColor: colors.white,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: 15,
              fontWeight: '700',
              color: isToday ? colors.teal[700] : colors.ink[900],
            }}
          >
            {isToday ? t('canteen.today', { day: title }) : title}
          </Text>
          <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
            {meal ? t(`canteen.status.${meal.status}`) : t('canteen.notBooked')}
          </Text>
        </View>
        {meal?.status === 'SERVED' ? null : (
          <BookingButton day={day} isBooked={isBooked} disabled={isBusy} onPress={onToggle} />
        )}
      </View>
      {children}
      {meal ? <DishesToCheck meal={meal} /> : null}
    </View>
  );
}

function BookingButton({
  day,
  isBooked,
  disabled,
  onPress,
}: {
  day: string;
  isBooked: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  // A booked day is the chosen one; a day to book is plain.
  const tint = isBooked
    ? colors.teal
    : { 50: colors.surface, 100: colors.outline, 700: colors.ink[700] };
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t(isBooked ? 'canteen.cancelOn' : 'canteen.bookOn', {
        day: dayName(day),
      })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: tint[100],
        backgroundColor: tint[50],
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <Ionicons name={isBooked ? 'close' : 'add'} size={16} color={tint[700]} />
      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink[900] }}>
        {t(isBooked ? 'canteen.cancel' : 'canteen.book')}
      </Text>
    </Pressable>
  );
}
