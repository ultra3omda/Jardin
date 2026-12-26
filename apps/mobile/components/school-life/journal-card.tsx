import type { ReactNode } from 'react';

import { Card, Text } from '@klasso/ui-mobile';
import type { AttendanceStatus } from '@/lib/api/attendance';
import type { DailyLogEntry } from '@/lib/api/journal';
import type { StationName } from './day-stations';
import { DayThread } from './day-thread';

interface JournalCardProps {
  entry: DailyLogEntry;
  /** How the child was marked at the register that day, when the screen knows it. */
  presence?: AttendanceStatus | null;
  /** What the staff can do with the entry; left out, the card is only read. */
  actions?: ReactNode;
  /** Where the staff writes: a station opens the form that corrects it. */
  onStation?: (station: StationName) => void;
}

/** The day of one child: its name, then the thread of what happened, as the parents read it too. */
export function JournalCard({ entry, presence, actions, onStation }: JournalCardProps) {
  return (
    <Card style={{ marginBottom: 16, gap: 16 }}>
      <Text variant="cardTitle">{entry.studentName}</Text>
      <DayThread entry={entry} presence={presence} onStation={onStation} />
      {actions}
    </Card>
  );
}
