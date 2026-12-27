import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, StatusChip, Text } from '@klasso/ui-mobile';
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
  /** The change on its way is that of this day: its button turns. */
  isChanging?: boolean;
  /** Books the meal, or cancels it when it is booked. */
  onToggle: () => void;
  /** What is served, and what came of the last change. */
  children: ReactNode;
}

/** A day at the canteen, as a parent plans it. */
export function MealDayCard({
  day,
  isToday,
  meal,
  isBusy,
  isChanging = false,
  onToggle,
  children,
}: MealDayCardProps) {
  const { t } = useTranslation();
  const isBooked = meal?.status === 'RESERVED';
  const title = asTitle(dayName(day));
  return (
    <Card style={{ gap: 12, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="cardTitle">{isToday ? t('canteen.today', { day: title }) : title}</Text>
          {meal ? (
            <StatusChip
              domain="reservation"
              value={meal.status}
              label={t(`canteen.status.${meal.status}`)}
              accessibilityLiveRegion="polite"
            />
          ) : (
            <Text variant="hint" tone="muted">
              {t('canteen.notBooked')}
            </Text>
          )}
        </View>
        {meal?.status === 'SERVED' ? null : (
          // To book is outlined, as a plain thing to do; to cancel is a bare word: the day is
          // already said to be booked by its chip.
          <Button
            label={t(isBooked ? 'canteen.cancel' : 'canteen.book')}
            variant={isBooked ? 'ghost' : 'secondary'}
            accessibilityLabel={t(isBooked ? 'canteen.cancelOn' : 'canteen.bookOn', {
              day: dayName(day),
            })}
            loading={isChanging}
            disabled={isBusy}
            onPress={onToggle}
          />
        )}
      </View>
      {children}
      {meal ? <DishesToCheck meal={meal} /> : null}
    </Card>
  );
}
