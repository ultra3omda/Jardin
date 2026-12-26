import { inDinars } from './cells';
import { beyond } from '../../common/group-by';
import { type PupilCandidate, type PupilMatch, pupilMatcher } from './match-pupil';
import { nameKey } from './names';
import type { PaymentRow } from './payment-rows';
import { type Remark, remarksOn } from './remarks';
import type { KnownPayment } from './school-snapshot';
import { isMisspelling } from './spelling';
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
  const { namesakes, misspelt } = holdersOf(lines, known.map(identify), candidates);
  const refs = new Map(candidates.map(({ pupilId, ref }) => [pupilId, ref]));

  const settled = lines.map((line) => ({
    ...line,
    holderId: namesakes.get(line) ?? misspelt.get(line) ?? null,
  }));
  const lost = settled.filter(({ pupilId, holderId }) => pupilId === null && holderId === null);
  return {
    attached: settled.flatMap(({ row, match: found, pupilId, holderId }) => {
      if (holderId !== null) return [{ row, pupilId: holderId, isOtherClass: false }];
      const isOtherClass = found.kind === 'found' && found.isOtherClass;
      return pupilId === null ? [] : [{ row, pupilId, isOtherClass }];
    }),
    unmatched: lost.map(({ row }) => row),
    remarks: [
      ...remarksOn(
        'unmatched-payments',
        lost.map(({ row, match: found }) => `${amountRef(row)} (${reasonOf(found)})`),
      ),
      ...remarksOn(
        'other-name-payments',
        [...new Set(misspelt.values())].flatMap((pupilId) => refs.get(pupilId) ?? []),
      ),
    ],
  };
}

function toLine(row: PaymentRow, match: PupilMatch): Line {
  const pupilId = match.kind === 'found' ? match.pupil.pupilId : null;
  return { row, match, pupilId, print: pupilId === null ? null : printOf(row, pupilId) };
}

/** The pupils who have, in Klasso, the payment of a line that seemed new. */
interface Holders {
  namesakes: ReadonlyMap<Line, string>;
  misspelt: ReadonlyMap<Line, string>;
}

/**
 * For the lines Klasso does not seem to have, the pupil of a stored payment that is the
 * same and that no line accounts for: a namesake's first, then, for a name nobody has,
 * one a few letters apart. A payment that the school cancelled holds nothing back.
 */
function holdersOf(
  lines: readonly Line[],
  stored: readonly StoredPayment[],
  candidates: readonly PupilCandidate[],
): Holders {
  const names = new Map(candidates.map(({ pupilId, name }) => [pupilId, name]));
  const nameOf = ({ payment }: StoredPayment) => names.get(payment.pupilId) ?? '';
  const free = leftOver(
    stored,
    lines.map(({ print }) => print),
  ).filter(({ payment }) => payment.status !== 'CANCELLED');
  const unknown = beyond(
    lines,
    ({ print }) => print,
    stored.map(({ print }) => print),
  );

  const namesakes = pairUp(
    unknown,
    free,
    ({ row }, payment) => nameKey(nameOf(payment)) === nameKey(row.name),
  );
  const taken = new Set(namesakes.values());
  const misspelt = pairUp(
    unknown.filter((line) => line.match.kind === 'unknown' && !namesakes.has(line)),
    free.filter((payment) => !taken.has(payment)),
    ({ row }, payment) => isMisspelling(nameOf(payment), row.name),
  );
  return { namesakes: pupilsOf(namesakes), misspelt: pupilsOf(misspelt) };
}

/** Gives a line the first stored payment that is the same and its own; each serves once. */
function pairUp(
  lines: readonly Line[],
  stored: readonly StoredPayment[],
  isItsOwn: (line: Line, payment: StoredPayment) => boolean,
): Map<Line, StoredPayment> {
  const lineOf = new Map<StoredPayment, Line>();
  for (const line of lines) {
    const own = stored.find(
      (payment) =>
        !lineOf.has(payment) && isSamePayment(line.row, payment) && isItsOwn(line, payment),
    );
    if (own) lineOf.set(own, line);
  }
  return new Map([...lineOf].map(([payment, line]) => [line, payment]));
}

function pupilsOf(pairs: ReadonlyMap<Line, StoredPayment>): Map<Line, string> {
  return new Map([...pairs].map(([line, { payment }]) => [line, payment.pupilId ?? '']));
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
