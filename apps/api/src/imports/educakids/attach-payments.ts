import { inDinars } from './cells';
import { type PupilCandidate, type PupilMatch, pupilMatcher } from './match-pupil';
import type { PaymentRow } from './payment-rows';
import { pupilRef, type Remark, remarksOn } from './remarks';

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

/** `pupilIdOf` gives the file of a pupil in Klasso, when they have one or will have one. */
export function attachPayments(
  rows: readonly PaymentRow[],
  candidates: readonly PupilCandidate[],
  pupilIdOf: (ekId: string) => string | undefined,
): AttachedPayments {
  const match = pupilMatcher(candidates);
  const matches = rows.map((row) => {
    const found = match(row);
    return {
      row,
      found,
      pupilId: found.kind === 'found' ? pupilIdOf(found.ekId) : undefined,
      isOtherClass: found.kind === 'found' && found.isOtherClass,
    };
  });
  const lost = matches.filter(({ pupilId }) => pupilId === undefined);
  return {
    attached: matches.flatMap(({ row, pupilId, isOtherClass }) =>
      pupilId === undefined ? [] : [{ row, pupilId, isOtherClass }],
    ),
    unmatched: lost.map(({ row }) => row),
    remarks: remarksOn(
      'unmatched-payments',
      lost.map(({ row, found }) => `${amountRef(row)} (${reasonOf(found)})`),
    ),
  };
}

function reasonOf(match: PupilMatch): string {
  if (match.kind === 'unknown') return 'aucun élève de ce nom';
  if (match.kind === 'several') return match.ekIds.map(pupilRef).join(' ou ');
  return `${pupilRef(match.ekId)}, non importé`;
}
