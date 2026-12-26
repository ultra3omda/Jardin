import type { AttendanceSheet } from '@/lib/api/attendance';

/** Where a class stands today, and so what its teacher does next. */
export type GroupState =
  /** Its register could not be read, or is still being read: nothing is claimed about it. */
  | { step: 'unknown' }
  | { step: 'toCall' }
  /** At the nursery: the register is called, and some children have no journal yet. */
  | { step: 'journal'; written: number; expected: number }
  | { step: 'done' };

interface Known {
  /** The register of the day, when it could be read. */
  sheet: AttendanceSheet | undefined;
  /**
   * How many children of the class have their journal of the day; `null` while it is not known.
   * Left out where no journal is kept.
   */
  journals?: number | null;
}

/**
 * Read from what the roll call and the journal already hold. A register is called once a child
 * is marked; a journal is expected for each child who came, not for one who is absent or excused.
 */
const isAway = (status: string | null) => status === 'ABSENT' || status === 'EXCUSED';

export function groupStateOf({ sheet, journals }: Known): GroupState {
  if (!sheet) return { step: 'unknown' };
  if (sheet.lines.length > 0 && sheet.lines.every(({ status }) => status === null)) {
    return { step: 'toCall' };
  }
  if (journals === undefined) return { step: 'done' };
  if (journals === null) return { step: 'unknown' };
  const expected = sheet.lines.filter(({ status }) => !isAway(status)).length;
  return journals < expected ? { step: 'journal', written: journals, expected } : { step: 'done' };
}

/** The first class that still asks for something: its button is the one filled on the screen. */
export function firstToDo(states: GroupState[]): number {
  return states.findIndex(({ step }) => step === 'toCall' || step === 'journal');
}
