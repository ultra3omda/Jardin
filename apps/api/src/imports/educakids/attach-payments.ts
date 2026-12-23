import { inDinars } from './cells';
import { beyond } from './group-by';
import { type PupilCandidate, type PupilMatch, pupilMatcher } from './match-pupil';
import { haveCommonWord, nameKey } from './names';
import type { PaymentRow } from './payment-rows';
import { type Remark, remarksOn } from './remarks';
import type { KnownPayment } from './school-snapshot';
import { identify, leftOver, printOf, type StoredPayment } from './stored-payments';

/** A payment of the export, and the file of the pupil it was made for. */
export interface AttachedPayment {
  row: PaymentRow;
  pupilId: string;
  /** The payment names another class than the pupil's: they may have moved, or be a namesake. */
  isOtherClass: boolean;
}

export interface AttachedPayments {
  attached: AttachedPayment[];
  unmatched: PaymentRow[];
  remarks: Remark[];
}

/** How a report names a payment: its line in the spreadsheet, and its amount. */
export function amountRef({ ref, millimes }: Pick<PaymentRow, 'ref' | 'millimes'>): string {
  return `${ref} ${inDinars(millimes)} TND`;
}

/** A line of the export, and whom its name and its class point at. */
interface Line {
  row: PaymentRow;
  match: PupilMatch;
  pupilId: string | null;
  /** Of the payment, once it is this pupil's. */
  print: string | null;
}

/**
 * Ties each payment to the file of its pupil, by name and class. One that Klasso
 * already has stays with the pupil who has it: a newcomer of the same name, or a
 * spelling corrected since, would otherwise have it written a second time.
 */
export function attachPayments(
  rows: readonly PaymentRow[],
  candidates: readonly PupilCandidate[],
  known: readonly KnownPayment[],
): AttachedPayments {
  const match = pupilMatcher(candidates);
  const lines = rows.map((row) => toLine(row, match(row)));
  const holders = holdersOf(lines, known.map(identify), candidates);

  const settled = lines.map((line) => ({ ...line, holderId: holders.get(line) ?? null }));
  const lost = settled.filter(({ pupilId, holderId }) => pupilId === null && holderId === null);
  return {
    attached: settled.flatMap(({ row, match: found, pupilId, holderId }) => {
      if (holderId !== null) return [{ row, pupilId: holderId, isOtherClass: false }];
      const isOtherClass = found.kind === 'found' && found.isOtherClass;
      return pupilId === null ? [] : [{ row, pupilId, isOtherClass }];
    }),
    unmatched: lost.map(({ row }) => row),
    remarks: remarksOn(
      'unmatched-payments',
      lost.map(({ row, match: found }) => `${amountRef(row)} (${reasonOf(found)})`),
    ),
  };
}

function toLine(row: PaymentRow, match: PupilMatch): Line {
  const pupilId = match.kind === 'found' ? match.pupil.pupilId : null;
  return { row, match, pupilId, print: pupilId === null ? null : printOf(row, pupilId) };
}

/**
 * For the lines Klasso does not seem to have, the pupil of a stored payment that is the
 * same and that no line accounts for: a namesake's, or, for a line without a pupil, one
 * whose name has a word in common. One that the school cancelled holds nothing back.
 */
function holdersOf(
  lines: readonly Line[],
  stored: readonly StoredPayment[],
  candidates: readonly PupilCandidate[],
): ReadonlyMap<Line, string> {
  const names = new Map(candidates.map(({ pupilId, name }) => [pupilId, name]));
  const free = leftOver(
    stored,
    lines.map(({ print }) => print),
  ).filter(({ payment }) => payment.status !== 'CANCELLED');
  const unknown = beyond(
    lines,
    ({ print }) => print,
    stored.map(({ print }) => print),
  );

  const found = new Map<StoredPayment, Line>();
  for (const line of unknown) {
    const { row } = line;
    const same = free.filter((payment) => !found.has(payment) && isSamePayment(row, payment));
    const nameOf = ({ payment }: StoredPayment) => names.get(payment.pupilId) ?? '';
    const namesake = same.find((payment) => nameKey(nameOf(payment)) === nameKey(row.name));
    const misspelt = same.find((payment) => haveCommonWord(nameOf(payment), row.name));
    const holder = namesake ?? (line.pupilId === null ? misspelt : undefined);
    if (holder) found.set(holder, line);
  }
  return new Map([...found].map(([{ payment }, line]) => [line, payment.pupilId ?? '']));
}

/** Whether a line says of a stored payment all that Klasso knows, but for the name. */
function isSamePayment(row: PaymentRow, { method, print, payment }: StoredPayment): boolean {
  const { pupilId, millimes } = payment;
  return (
    pupilId !== null &&
    method === row.method &&
    millimes === row.millimes &&
    print === printOf(row, pupilId)
  );
}

function reasonOf(match: PupilMatch): string {
  if (match.kind === 'unknown') return 'aucun élève de ce nom';
  if (match.kind === 'several') return match.pupils.map(({ ref }) => ref).join(' ou ');
  return `${match.pupil.ref}, non importé`;
}
