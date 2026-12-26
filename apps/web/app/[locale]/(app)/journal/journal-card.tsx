import type { ReactNode } from 'react';

import type { AttendanceStatus } from '@/components/attendance/attendance-status-badge';
import { DayThread } from '@/components/journal/day-thread';
import { Surface } from '@/components/ui/card';
import type { DailyLog } from '@/lib/api/journal';

export interface JournalCardProps {
  entry: DailyLog;
  /** What the staff can do with the entry. */
  actions?: ReactNode;
  /** Whether the child was there, where the page knows it. */
  presence?: AttendanceStatus;
}

/** The day of one child, as their parents read it too: their name, then the thread of the day. */
export function JournalCard({ entry, actions, presence }: JournalCardProps) {
  return (
    <Surface asChild>
      <article aria-label={entry.studentName} className="flex flex-col gap-4">
        <h3 className="break-words text-base font-semibold leading-6 text-foreground">
          {entry.studentName}
        </h3>
        <DayThread entry={entry} presence={presence} />
        {actions && (
          <div className="mt-auto flex flex-wrap gap-2 border-t border-hairline pt-4">
            {actions}
          </div>
        )}
      </article>
    </Surface>
  );
}
