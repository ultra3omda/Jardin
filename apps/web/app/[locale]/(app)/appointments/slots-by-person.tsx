'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { slotTime, type AppointmentSlot } from '@/lib/api/appointments';
import { useSchoolClock } from '@/lib/api/school-clock';
import { roleName } from '@/lib/messaging/conversation';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

interface Props {
  slots: AppointmentSlot[];
  /** What a press on a time does; without it, the times are only shown. */
  action?: { verb: string; icon?: ReactNode; onPick: (slot: AppointmentSlot) => void };
}

/** Free slots, under the person they are with and the day they are on. */
export function SlotsByPerson({ slots, action }: Props): JSX.Element {
  const clock = useSchoolClock();
  const terms = useSchoolTerms();
  const people = groupedBy(slots, ({ staffUserId }) => staffUserId).sort(([a], [b]) =>
    (a.staffName ?? '').localeCompare(b.staffName ?? '', 'fr'),
  );
  return (
    <ul className="grid items-start gap-4 lg:grid-cols-2">
      {people.map((ofPerson) => {
        const [{ staffUserId, staffName, staffRole }] = ofPerson;
        const days = groupedBy(ofPerson, (slot) => slotTime(slot, clock).day);
        return (
          <li key={staffUserId} className="space-y-3 rounded-lg border bg-card p-4">
            <div>
              <h3 className="font-semibold text-navy-900">{staffName}</h3>
              {staffRole && (
                <p className="text-sm text-ink-500">{roleName({ role: staffRole }, terms)}</p>
              )}
            </div>
            {days.map((ofDay) => {
              const { day } = slotTime(ofDay[0], clock);
              return (
                <div key={day}>
                  <p className="text-sm font-medium first-letter:uppercase">{day}</p>
                  <ul className="mt-1.5 flex flex-wrap gap-2">
                    {ofDay.map((slot) => (
                      <li key={slot.id}>
                        <SlotTime slot={slot} hours={slotTime(slot, clock).hours} action={action}>
                          {` le ${day}, avec ${staffName}`}
                        </SlotTime>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </li>
        );
      })}
    </ul>
  );
}

interface SlotTimeProps {
  slot: AppointmentSlot;
  hours: string;
  action: Props['action'];
  /** What completes the time, for those who do not see the day and the person above. */
  children: string;
}

function SlotTime({ slot, hours, action, children }: SlotTimeProps): JSX.Element {
  if (!action) {
    return (
      <span className="block rounded-md border px-3 py-1.5 text-sm tabular-nums">{hours}</span>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-1.5 tabular-nums"
      onClick={() => action.onPick(slot)}
    >
      <span className="sr-only">{action.verb}</span> {hours}
      {action.icon}
      <span className="sr-only">{children}</span>
    </Button>
  );
}

/** The groups come in the order of their first element. */
function groupedBy<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  items.forEach((item) => groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]));
  return Array.from(groups.values());
}
