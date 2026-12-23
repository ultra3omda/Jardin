import { describe, expect, it } from 'vitest';

import {
  idMaker,
  inKlasso,
  listed,
  paid,
  planOf,
  written,
} from '../../../test/support/educakids-plan';
import type { ImportPlan } from './plan';
import type { KnownPayment, KnownPupil } from './school-snapshot';

/** Invented schools, always the same ones: one that fails can be played again by its number. */
const SCHOOLS = Array.from({ length: 40 }, (_, index) => index + 1);
const IMPORTS = 5;
const GROUPS = ['3 ans: Les Essais', '4 ans: Les Essais', '4 ans: Les Protos', '5 ans: Les Grands'];
const FAMILIES = ['Testfam', 'Doublefam', 'Ben Autrefam'];
const FIRST_NAMES = [
  ...['Sami', 'Lina', 'Adam', 'Yasmine', 'Oussama', 'Ines'],
  ...['Rania', 'Walid', 'Khalil', 'Mouna', 'Hedi', 'Zeineb'],
];
/** What a payment that Klasso has and the export seems to lack gives. */
const GONE = ['vanished-payments', 'earlier-payments'];

interface Child {
  ekId: string;
  first: string;
  last: string;
  group: string;
  isHere: boolean;
}

interface School {
  children: Child[];
  cash: ReturnType<typeof paid>[];
}

interface Klasso {
  pupils: KnownPupil[];
  payments: KnownPayment[];
}

interface Dice {
  chance: (share: number) => boolean;
  pick: <T>(some: readonly T[]) => T;
}

/** Park and Miller's generator: the same numbers for the same seed. */
function diceOf(seed: number): Dice {
  const MODULUS = 2_147_483_647;
  let state = seed;
  const roll = () => {
    state = (state * 48_271) % MODULUS;
    return state / MODULUS;
  };
  return {
    chance: (share) => roll() < share,
    pick: <T>(some: readonly T[]) => some[Math.floor(roll() * some.length)] as T,
  };
}

/** One letter for another, once in the life of a name. */
const corrected = (first: string) =>
  FIRST_NAMES.includes(first) ? `${first.slice(0, -1)}x` : first;

/** Two of them may have the same name, or brothers and sisters only share the family's. */
function newChild(index: number, { pick }: Dice, areNamesakes: boolean): Child {
  const names = areNamesakes
    ? { first: pick(FIRST_NAMES.slice(0, 3)), last: pick(FAMILIES) }
    : {
        first: FIRST_NAMES[index % FIRST_NAMES.length] ?? '',
        last: FAMILIES[Math.floor(index / FIRST_NAMES.length)] ?? '',
      };
  return { ekId: String(101 + index), ...names, group: pick(GROUPS), isHere: true };
}

function nextMonth(school: School, month: number, dice: Dice, areNamesakes: boolean): School {
  const { chance, pick } = dice;
  const before = school.children.map((child) => ({
    ...child,
    first: !areNamesakes && chance(0.1) ? corrected(child.first) : child.first,
    group: chance(0.2) ? pick(GROUPS) : child.group,
    isHere: child.isHere && !chance(0.15),
  }));
  const arrived = Array.from({ length: month === 0 ? 12 : 3 }, (_, index) =>
    newChild(before.length + index, dice, areNamesakes),
  );
  const children = [...before, ...arrived];
  const here = children.filter(({ isHere }) => isHere);
  const cash = Array.from({ length: 8 }, () => {
    const { first, last, group } = pick(here);
    const [col1 = '', col2 = ''] = group.split(': ');
    const names = { ...paid(`${first} ${last}`), col1, col2 };
    return { ...names, col3: pick([100, 150]), col7: `2026-0${month + 1}-11Z` };
  });
  // The newest first, as in EducaKids.
  return { children, cash: [...cash, ...school.cash] };
}

/** What the school does in Klasso meanwhile: archive those who left, correct a name. */
function touched({ pupils, payments }: Klasso, { children }: School, dice: Dice, isExact: boolean) {
  const left = new Set(children.filter(({ isHere }) => !isHere).map(({ ekId }) => ekId));
  return {
    payments,
    pupils: pupils.map((pupil): KnownPupil => {
      const hasLeft = pupil.hasLeft || (left.has(pupil.ekId ?? '') && dice.chance(0.7));
      if (isExact || !dice.chance(0.1)) return { ...pupil, hasLeft };
      const firstName = corrected(pupil.firstName);
      return { ...pupil, hasLeft, firstName, editedFields: new Set(['firstName']) };
    }),
  };
}

function imported({ pupils, payments }: Klasso, { pupils: planned, ...plan }: ImportPlan): Klasso {
  const changes = new Map(planned.update.map((update) => [update.id, update.changes]));
  return {
    pupils: [
      ...pupils.map((pupil) => ({ ...pupil, ...changes.get(pupil.id) })),
      ...planned.create.map(({ id, ekId, firstName, lastName }) =>
        inKlasso(id, { ekId, firstName, lastName }),
      ),
    ],
    payments: [...payments, ...written({ pupils: planned, ...plan })],
  };
}

describe.each([
  ['namesakes who come, leave and change group', true],
  ['names corrected in Klasso and in EducaKids', false],
])('buildPlan, import after import, with %s', (_, areNamesakes) => {
  it.each(SCHOOLS)('writes each payment once (school %i)', (seed) => {
    const dice = diceOf(seed);
    const newId = idMaker();
    let school: School = { children: [], cash: [] };
    let klasso: Klasso = { pupils: [], payments: [] };

    for (let month = 0; month < IMPORTS; month++) {
      school = nextMonth(school, month, dice, areNamesakes);
      klasso = touched(klasso, school, dice, areNamesakes);
      const pupils = school.children
        .filter(({ isHere }) => isHere)
        .map(({ ekId, first, last, group }) => listed(ekId, `${last} ${first}`, group));
      const content = { pupils, cash: school.cash };

      const plan = planOf(content, klasso, newId);
      klasso = imported(klasso, plan);

      const codes = plan.remarks.map(({ code }) => code);
      const unmatched = codes.filter((code) => code === 'unmatched-payments');
      expect(codes.filter((code) => GONE.includes(code))).toEqual([]);
      expect(klasso.payments).toHaveLength(school.cash.length - unmatched.length);
      expect(planOf(content, klasso, newId).payments.create).toEqual([]);
      if (!areNamesakes) expect(unmatched).toEqual([]);
    }
  });
});
