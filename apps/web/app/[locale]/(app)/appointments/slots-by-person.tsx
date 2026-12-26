'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { slotTime, type AppointmentSlot } from '@/lib/api/appointments';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { roleName } from '@/lib/messaging/conversation';

interface Props {
  slots: AppointmentSlot[];
  /** What a press on a time does; without it, the times are only shown. */
  action?: {
    /** The whole name of the button, for those who do not see the day and the person above it. */
    nameOf: (slot: { day: string; hours: string; name: string }) => string;
    icon?: ReactNode;
    onPick: (slot: AppointmentSlot) => void;
  };
}

/** Free slots, under the person they are with and the day they are on. */
export function SlotsByPerson({ slots, action }: Props): JSX.Element {
  const locale = useLocale();
  const people = groupedBy(slots, ({ staffUserId }) => staffUserId).sort(([a], [b]) =>
    (a.staffName ?? '').localeCompare(b.staffName ?? '', locale),
  );
  return (
    <ul className="grid items-start gap-4 lg:grid-cols-2">
      {people.map((ofPerson) => (
        <Surface key={ofPerson[0].staffUserId} asChild>
          <li className="space-y-3">
            <PersonSlots slots={ofPerson} action={action} />
          </li>
        </Surface>
      ))}
    </ul>
  );
}

function PersonSlots({ slots, action }: Props): JSX.Element {
  const t = useTranslations('appointments');
  const tFields = useSchoolTexts('fields');
  const formats = useFormats();
  const [{ staffName, staffRole }] = slots;
  const name = staffName ?? t('deletedAccount');
  const days = groupedBy(slots, (slot) => slotTime(slot, formats).day);
  return (
    <>
      <div>
        <h3 className="text-base font-semibold leading-6 text-foreground">{name}</h3>
        {staffRole && (
          <p className="text-sm text-muted-foreground">{roleName({ role: staffRole }, tFields)}</p>
        )}
      </div>
      {days.map((ofDay) => {
        const { day } = slotTime(ofDay[0], formats);
        return (
          <div key={day}>
            <p className="text-sm font-medium text-foreground first-letter:capitalize">{day}</p>
            <ul className="mt-1.5 flex flex-wrap gap-2">
              {ofDay.map((slot) => (
                <li key={slot.id}>
                  <SlotTime slot={slot} name={name} action={action} />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

interface SlotTimeProps {
  slot: AppointmentSlot;
  /** Whom it is with. */
  name: string;
  action: Props['action'];
}

function SlotTime({ slot, name, action }: SlotTimeProps): JSX.Element {
  const { day, hours } = slotTime(slot, useFormats());
  if (!action) {
    return (
      <span className="flex h-11 items-center rounded-md bg-sunken px-4 text-sm tabular-nums text-foreground">
        {hours}
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={action.nameOf({ day, hours, name })}
      className="tabular-nums"
      onClick={() => action.onPick(slot)}
    >
      {hours}
      {action.icon}
    </Button>
  );
}

/** The groups come in the order of their first element. */
function groupedBy<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  items.forEach((item) => groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]));
  return Array.from(groups.values());
}
