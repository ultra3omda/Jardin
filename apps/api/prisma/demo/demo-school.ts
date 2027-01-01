/** One demo school as its content files see it: its people, its classes, its day. */
import { createHash } from 'node:crypto';

import type { Sex, TenantType, UserRole } from '@prisma/client';

import { DEMO_USER_NAMES, type DemoSchoolSlug } from '../../src/demo-login/demo-login.tenants';
import type { DemoClock } from './demo-clock';

/** Age that the children of a level reach during the first year of the school year. */
export const AGE_OF_LEVEL = { PS: 3, MS: 4, GS: 5, CP: 6, CE1: 7, CE2: 8 } as const;
export type DemoLevel = keyof typeof AGE_OF_LEVEL;

export interface ClassPlan {
  /** Short name used in the ids and by the other plans. */
  key: string;
  name: string;
  level: DemoLevel;
  room: string;
  /** Account of the teacher in charge. */
  teacher: string;
}

export interface TeamMember {
  /** Beginning of the address of the account: `prof.math`. */
  key: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  /** Paid by the school, and never opens Klasso. */
  hasNoAccess?: true;
}

export interface FamilyPlan {
  lastName: string;
  mother: string;
  father?: string;
  /** The mother gave none: no message of Klasso gets to her. */
  hasNoEmail?: true;
  children: { firstName: string; sex: Sex; classKey: string }[];
}

/** Who lives in a demo school. The first family is the one of the demo parent. */
export interface SchoolPlan {
  type: TenantType;
  classes: ClassPlan[];
  /** The team and the demo parent; the others come with their families. */
  team: TeamMember[];
  families: FamilyPlan[];
}

export interface DemoPupil {
  id: string;
  /** What the ids of everything about this child contain: `lina_ben_ali`. */
  key: string;
  firstName: string;
  lastName: string;
  fullName: string;
  sex: Sex;
  level: DemoLevel;
  classId: string;
  className: string;
  /** The parent the school calls first. */
  motherId: string;
}

export interface DemoClass extends ClassPlan {
  id: string;
  teacherId: string;
  pupils: DemoPupil[];
}

export interface DemoSchool {
  /** The id of its tenant. */
  id: string;
  slug: DemoSchoolSlug;
  name: string;
  clock: DemoClock;
  plan: SchoolPlan;
  classes: DemoClass[];
  pupils: DemoPupil[];
  /** The children of the demo parent. */
  children: DemoPupil[];
  /**
   * The same id every night for the same thing, so that a page left open the day
   * before still opens.
   */
  rowId(...parts: (string | number)[]): string;
  /** The id of an account from the beginning of its address. */
  accountId(key: string): string;
  /** Who holds an account: `Salma Ben Ali`. */
  nameOf(key: string): string;
}

/** The demo parent, whose family comes first in every plan. */
export const DEMO_PARENT = 'parent';

export function describeSchool(
  about: Pick<DemoSchool, 'id' | 'slug' | 'name' | 'clock' | 'plan'>,
  /** Accounts that already exist, by address: they keep their id. */
  knownAccounts: ReadonlyMap<string, string> = new Map(),
): DemoSchool {
  const { slug, plan } = about;
  const rowId = (...parts: (string | number)[]) => idFor([slug, ...parts].map(inId).join('_'));
  const accountId = (key: string) => knownAccounts.get(addressOf(slug, key)) ?? rowId('usr', key);

  const classes = plan.classes.map((planned) => {
    const id = rowId('cls', planned.key);
    const pupils = plan.families.flatMap((family, i) =>
      family.children
        .filter(({ classKey }) => classKey === planned.key)
        .map(({ firstName, sex }) => ({
          id: rowId('stu', firstName, family.lastName),
          key: inId(`${firstName} ${family.lastName}`),
          firstName,
          lastName: family.lastName,
          fullName: `${firstName} ${family.lastName}`,
          sex,
          level: planned.level,
          classId: id,
          className: planned.name,
          motherId: accountId(motherKey(family, i)),
        })),
    );
    return { ...planned, id, teacherId: accountId(planned.teacher), pupils };
  });
  const pupils = classes.flatMap((group) => group.pupils);
  const children = pupils.filter(({ motherId }) => motherId === accountId(DEMO_PARENT));
  const nameOf = (key: string) => nameOfAccount(about, key);
  return { ...about, classes, pupils, children, rowId, accountId, nameOf };
}

function nameOfAccount({ slug, plan }: Pick<DemoSchool, 'slug' | 'plan'>, key: string): string {
  const mothers = plan.families.map((family, i) => ({
    key: motherKey(family, i),
    firstName: family.mother,
    lastName: family.lastName,
  }));
  const holder =
    DEMO_USER_NAMES[addressOf(slug, key)] ??
    [...plan.team, ...mothers].find((candidate) => candidate.key === key);
  if (!holder) throw new Error(`Nobody has the account ${key} in this demo school`);
  return `${holder.firstName} ${holder.lastName}`;
}

/** A child whom the texts of the demo name. */
export function pupilNamed({ pupils }: DemoSchool, fullName: string): DemoPupil {
  const pupil = pupils.find((candidate) => candidate.fullName === fullName);
  if (!pupil) throw new Error(`Nobody is called ${fullName} in this demo school`);
  return pupil;
}

export function classOf({ classes }: DemoSchool, key: string): DemoClass {
  const group = classes.find((candidate) => candidate.key === key);
  if (!group) throw new Error(`This demo school has no class ${key}`);
  return group;
}

/** The account of a mother: the demo parent for the first family. */
export function motherKey({ lastName }: FamilyPlan, position: number): string {
  return position === 0 ? DEMO_PARENT : `${DEMO_PARENT}.${inAddress(lastName)}`;
}

export function fatherKey({ lastName }: FamilyPlan): string {
  return `papa.${inAddress(lastName)}`;
}

/** An address of the demo: nothing is ever sent to it. */
export function addressOf(slug: DemoSchoolSlug, key: string): string {
  return `${key}@${slug}.klasso.tn`;
}

/** The address of a mother. What stands for one that was never given is what an import writes. */
export function motherAddress({ slug, plan }: DemoSchool, position: number): string {
  const family = plan.families[position];
  const key = motherKey(family, position);
  return family.hasNoEmail ? `${key}.${slug}@import.invalid` : addressOf(slug, key);
}

const ID_LENGTH = 24;

/** A letter then figures and letters, like every id of Klasso: some pages recognise them by it. */
function idFor(name: string): string {
  const print = createHash('sha256').update(name).digest('hex');
  return `d${print.slice(0, ID_LENGTH - 1)}`;
}

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const inId = (part: string | number): string => plain(String(part)).replace(/[^a-z0-9]+/g, '_');
const inAddress = (name: string): string => plain(name).replace(/[^a-z0-9]+/g, '');
