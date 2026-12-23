import { groupBy } from './group-by';
import { foldWords, nameKey } from './names';

/** A pupil a payment may belong to. */
export interface PupilCandidate {
  /** How a report names them: a number, never a name. */
  ref: string;
  /** Their file in Klasso; null when the import leaves them out. */
  pupilId: string | null;
  name: string;
  level: string;
  className: string;
}

export type PupilMatch =
  | { kind: 'found'; pupil: PupilCandidate; isOtherClass: boolean }
  | { kind: 'several'; pupils: PupilCandidate[] }
  | { kind: 'unknown' };

type PaymentOf = Pick<PupilCandidate, 'name' | 'level' | 'className'>;

/**
 * Ties a payment to a pupil by name. The class only settles between pupils of the
 * same name: it is the one the child was in when they paid, not always today's.
 */
export function pupilMatcher(
  pupils: readonly PupilCandidate[],
): (payment: PaymentOf) => PupilMatch {
  const byName = groupBy(pupils, ({ name }) => nameKey(name));

  return (payment) => {
    const sameName = byName.get(nameKey(payment.name)) ?? [];
    if (sameName.length === 0 || nameKey(payment.name) === '') return { kind: 'unknown' };

    const sameClass = sameName.filter((pupil) => isSame(pupil.className, payment.className));
    const sameLevel = sameClass.filter((pupil) => isSame(pupil.level, payment.level));
    const found = onlyOne(sameLevel) ?? onlyOne(sameClass) ?? onlyOne(sameName);
    if (!found) return { kind: 'several', pupils: sameName };
    return {
      kind: 'found',
      pupil: found,
      isOtherClass: payment.className !== '' && !sameClass.includes(found),
    };
  };
}

function onlyOne<T>(items: readonly T[]): T | null {
  return items.length === 1 ? (items[0] ?? null) : null;
}

function isSame(one: string, other: string): boolean {
  return foldWords(one).join(' ') === foldWords(other).join(' ');
}
