import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { RADIUS_PX } from '@ecole-saas/shared';
import {
  ErrorState,
  Notice,
  Picker,
  Skeleton,
  Tap,
  Text,
  haptic,
  semantic,
} from '@klasso/ui-mobile';
import { Coming } from '@/components/ui/coming';
import {
  slotTime,
  useAppointmentTypes,
  useFreeSlots,
  type AppointmentSlot,
} from '@/lib/api/appointments';
import { roleLabel } from '@/lib/api/messaging';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { BookingSheet } from './booking-sheet';

/** A field to choose somebody, where the times will be. */
const CHOICE_HEIGHT = 96;

/** Where a parent chooses somebody, then a time with them. */
export function FreeSlots() {
  const { t } = useTranslation();
  const slots = useFreeSlots();
  const types = useAppointmentTypes();
  const [chosen, setChosen] = useState<AppointmentSlot | null>(null);
  const [isBooked, setBooked] = useState(false);

  return (
    <View>
      <Text variant="section" accessibilityRole="header" style={{ marginBottom: 12 }}>
        {t('appointments.bookTitle')}
      </Text>
      <View style={{ gap: 12 }}>
        {isBooked ? (
          <Notice role="positive" accessibilityRole="alert">
            {t('appointments.booked')}
          </Notice>
        ) : null}
        {slots.isPending || types.isPending ? (
          <Coming label={t('common.loading')}>
            <Skeleton height={CHOICE_HEIGHT} shape="block" />
          </Coming>
        ) : null}
        {slots.isLoadingError || types.isLoadingError ? (
          <ErrorState
            message={t('appointments.slotsNotLoaded')}
            onRetry={() => [slots, types].forEach(({ refetch }) => void refetch())}
          />
        ) : null}
        {slots.data && types.data ? (
          <TimesToBook slots={slots.data} canBook={types.data.length > 0} onPick={setChosen} />
        ) : null}
      </View>
      {chosen ? (
        <BookingSheet
          slot={chosen}
          types={types.data ?? []}
          onClose={(isDone) => {
            if (isDone) haptic('success');
            setChosen(null);
            setBooked(isDone);
          }}
        />
      ) : null}
    </View>
  );
}

interface TimesToBookProps {
  slots: AppointmentSlot[];
  /** False until the school has given a reason to choose from. */
  canBook: boolean;
  onPick: (slot: AppointmentSlot) => void;
}

function TimesToBook({ slots, canBook, onPick }: TimesToBookProps) {
  const { t } = useTranslation();
  const [personId, setPersonId] = useState('');
  if (slots.length === 0) return <Explanation>{t('appointments.noSlotYet')}</Explanation>;
  if (!canBook) return <Explanation>{t('appointments.noReasonYet')}</Explanation>;
  const people = groupedBy(slots, ({ staffUserId }) => staffUserId);
  const ofPerson =
    people.length === 1 ? people[0] : people.find(([s]) => s.staffUserId === personId);
  return (
    <>
      <Picker
        label={t('appointments.withWhom')}
        placeholder={t('appointments.choosePerson')}
        value={ofPerson?.[0].staffUserId ?? ''}
        onChange={setPersonId}
        options={people.map(([{ staffUserId, staffName, staffRole }]) => ({
          value: staffUserId,
          label: staffName ?? t('appointments.deletedAccount'),
          hint: roleLabel(staffRole),
        }))}
      />
      {ofPerson ? <TimesByDay slots={ofPerson} onPick={onPick} /> : null}
    </>
  );
}

function Explanation({ children }: { children: string }) {
  return <Text tone="muted">{children}</Text>;
}

function TimesByDay({ slots, onPick }: Pick<TimesToBookProps, 'slots' | 'onPick'>) {
  const { t } = useTranslation();
  const timeZone = useSchoolTimeZone();
  const days = groupedBy(slots, (slot) => slotTime(slot, timeZone).day);
  return days.map((ofDay) => {
    const { day } = slotTime(ofDay[0], timeZone);
    return (
      <View key={day} style={{ gap: 8 }}>
        <Text variant="hintStrong">{day}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ofDay.map((slot) => {
            const { hours } = slotTime(slot, timeZone);
            const name = slot.staffName ?? t('appointments.deletedAccount');
            return (
              <Tap
                key={slot.id}
                onPress={() => onPick(slot)}
                tint="sunken"
                accessibilityLabel={t('appointments.bookNamed', { hours, day, name })}
                style={{
                  justifyContent: 'center',
                  paddingHorizontal: 16,
                  borderRadius: RADIUS_PX.control,
                  borderWidth: 1,
                  borderColor: semantic.control,
                  backgroundColor: semantic.card,
                }}
              >
                <Text variant="button">{hours}</Text>
              </Tap>
            );
          })}
        </View>
      </View>
    );
  });
}

/** The groups come in the order of their first element, and none is empty. */
function groupedBy<T>(items: T[], keyOf: (item: T) => string): [T, ...T[]][] {
  const groups = new Map<string, [T, ...T[]]>();
  for (const item of items) {
    const group = groups.get(keyOf(item));
    groups.set(keyOf(item), group ? [...group, item] : [item]);
  }
  return [...groups.values()];
}
