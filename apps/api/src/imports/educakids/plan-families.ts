import { isUndeliverableEmail } from '../../common/email/undeliverable-address';
import { groupBy } from './group-by';
import { areSameFamily, foldWords } from './names';
import { internationalPhone, tunisianPhone } from './phone';
import type { PlannedPupil } from './plan-pupils';
import { pupilRef, type Remark, remarksOn } from './remarks';
import type { KnownAccount, SchoolSnapshot } from './school-snapshot';

export interface NewParent {
  id: string;
  externalRef: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface NewParentLink {
  parentId: string;
  pupilId: string;
  /** The address of the account: the contact of the pupil's file. */
  email: string;
}

export interface FamiliesPlan {
  create: NewParent[];
  /** The accounts the first import named after their number. */
  rename: { id: string; lastName: string }[];
  links: NewParentLink[];
  remarks: Remark[];
}

type School = Pick<SchoolSnapshot, 'parents' | 'pupils' | 'closedAccess'>;

/** The pupils of one number whose names can be those of one family. */
interface Family {
  phone: string;
  members: PlannedPupil[];
  /** Those who have no parent yet. */
  orphans: PlannedPupil[];
}

interface Home {
  family: Family;
  account: KnownAccount | null;
}

type Need = 'parent' | 'closed' | 'contact-only' | 'none';

/** RFC 2606 keeps it for addresses that cannot exist: nothing is ever sent there. */
const NO_MAILBOX = 'import.invalid';
const IMPORTED_REF = 'ek-parent-';
const FAMILY_REF = `${IMPORTED_REF}of-`;
const HAS_LETTERS = /\p{L}/u;

/**
 * EducaKids has one number for each pupil and no parent. A family is the pupils of
 * one plausible number whose names agree: a filler number, or one shared by two
 * families, must never open a child's file to somebody else's parent.
 */
export function planFamilies(
  pupils: readonly PlannedPupil[],
  school: School,
  newId: () => string,
): FamiliesPlan {
  const needs = groupBy(pupils, (pupil) => needOf(pupil, school));
  const orphans = needs.get('parent') ?? [];
  const families = familiesOf(pupils, orphans);
  const childrenOf = childrenByAccount(pupils, school);
  const homes = findHomes(families, school.parents, childrenOf);

  const opened = homes.filter(({ account }) => account === null).map(({ family }) => family);
  const create = opened.map((family) => newParent(family, newId()));
  const links = [
    ...homes.flatMap(({ family, account }) =>
      account && !account.isClosed ? linksTo(account, family) : [],
    ),
    ...create.flatMap((parent, index) => linksTo(parent, opened[index])),
  ];
  return {
    create,
    rename: renamesOf(school.parents, homes, childrenOf),
    links,
    remarks: [
      ...remarksOn('no-phone', refsOf(orphans.filter(({ phone }) => !tunisianPhone(phone)))),
      ...remarksOn('shared-phones', refsOf(sharingTheirNumber(families, homes, school.parents))),
      ...remarksOn('other-phones', refsOf(withAnotherNumber(pupils, school.parents))),
      ...remarksOn('closed-parents', refsOf([...(needs.get('closed') ?? []), ...shutOut(homes)])),
      ...remarksOn('contact-only', refsOf(needs.get('contact-only') ?? [])),
      ...remarksOn('parents-to-review', accountsToReview(school.parents, childrenOf)),
    ],
  };
}

function needOf({ id, isNew, known }: PlannedPupil, school: School): Need {
  if (isNew || !known) return 'parent';
  if (known.hasLeft) return 'none';
  const closed = new Set(school.parents.filter((p) => p.isClosed).map((parent) => parent.id));
  if (known.parentIds.some((parentId) => !closed.has(parentId))) return 'none';
  if (known.parentIds.length > 0 || school.closedAccess.has(id)) return 'closed';
  const hasContact = known.parentEmail !== '' && !isUndeliverableEmail(known.parentEmail);
  return hasContact ? 'contact-only' : 'parent';
}

/** Only the families that have something to be done for. */
function familiesOf(pupils: readonly PlannedPupil[], orphans: readonly PlannedPupil[]): Family[] {
  return [...groupBy(pupils, ({ phone }) => tunisianPhone(phone))]
    .flatMap(([phone, sharing]) =>
      phone === null ? [] : byFamilyName(sharing).map((members) => ({ phone, members })),
    )
    .map((family) => ({
      ...family,
      orphans: family.members.filter((member) => orphans.includes(member)),
    }))
    .filter((family) => family.orphans.length > 0);
}

/** Puts together those whose names agree, directly or through a third one. */
function byFamilyName<T extends { lastName: string }>(people: readonly T[]): T[][] {
  return people.reduce<T[][]>((families, person) => {
    const own = families.filter((family) =>
      family.some(({ lastName }) => areSameFamily(lastName, person.lastName)),
    );
    const others = families.filter((family) => !own.includes(family));
    return [...others, [...own.flat(), person]];
  }, []);
}

type ChildrenOf = (accountId: string) => { lastName: string }[];

/** The children of each account, under the name they will have after this import. */
function childrenByAccount(pupils: readonly PlannedPupil[], school: School): ChildrenOf {
  const planned = new Map(pupils.map(({ id, lastName }) => [id, lastName]));
  const pairs = school.pupils.flatMap(({ id, lastName, parentIds }) =>
    parentIds.map((parentId) => ({ parentId, lastName: planned.get(id) ?? lastName })),
  );
  const byAccount = groupBy(pairs, ({ parentId }) => parentId);
  return (accountId) => byAccount.get(accountId) ?? [];
}

/** The account each family already has. One account is never given to two families. */
function findHomes(
  families: readonly Family[],
  parents: readonly KnownAccount[],
  childrenOf: ChildrenOf,
): Home[] {
  return families.reduce<Home[]>((homes, family) => {
    const taken = homes.map(({ account }) => account?.id);
    const candidates = parents
      .filter(({ id }) => !taken.includes(id) && canBeTheirs(family, childrenOf(id)))
      .filter((account) => isTheirs(family, account) || looksLikeTheirs(family, account));
    const [account = null] = [
      ...candidates.filter((candidate) => !candidate.isClosed && isTheirs(family, candidate)),
      ...candidates.filter((candidate) => !candidate.isClosed),
      ...candidates,
    ];
    return [...homes, { family, account }];
  }, []);
}

/** The account of a brother or a sister, or the one opened for a pupil of this family. */
function isTheirs({ members }: Family, { id, externalRef }: KnownAccount): boolean {
  return members.some(
    ({ ekId, known }) => externalRef === FAMILY_REF + ekId || known?.parentIds.includes(id),
  );
}

function looksLikeTheirs({ phone, members }: Family, account: KnownAccount): boolean {
  if (tunisianPhone(account.phone) !== phone) return false;
  return isNamedAfterPhone(account) || isNameOf(members, account.lastName);
}

/** An account that already has the children of another family stays out of it. */
function canBeTheirs({ members }: Family, children: readonly { lastName: string }[]): boolean {
  return children.every(({ lastName }) => isNameOf(members, lastName));
}

function isNameOf(members: readonly PlannedPupil[], name: string): boolean {
  return members.some(({ lastName }) => areSameFamily(lastName, name));
}

function newParent({ phone, orphans }: Family, id: string): NewParent {
  const eldest = Math.min(...orphans.map(({ ekId }) => Number(ekId)));
  return {
    id,
    externalRef: `${FAMILY_REF}${eldest}`,
    lastName: familyName(orphans),
    email: `parent-${id}@${NO_MAILBOX}`,
    phone: internationalPhone(phone),
  };
}

/** The shortest one: a longer one may have kept a piece of a first name. */
function familyName(people: readonly { lastName: string }[]): string {
  const names = people.map(({ lastName }) => lastName);
  return [...names].sort((a, b) => foldWords(a).length - foldWords(b).length)[0] ?? '';
}

function linksTo(
  { id, email }: Pick<KnownAccount, 'id' | 'email'>,
  family: Family | undefined,
): NewParentLink[] {
  return (family?.orphans ?? []).map((pupil) => ({ parentId: id, pupilId: pupil.id, email }));
}

function isNamedAfterPhone({ externalRef, lastName }: KnownAccount): boolean {
  return Boolean(externalRef?.startsWith(IMPORTED_REF)) && !HAS_LETTERS.test(lastName);
}

function renamesOf(
  parents: readonly KnownAccount[],
  homes: readonly Home[],
  childrenOf: ChildrenOf,
): FamiliesPlan['rename'] {
  return parents
    .filter((account) => !account.isClosed && isNamedAfterPhone(account))
    .flatMap(({ id }) => {
      const newcomers = homes.find(({ account }) => account?.id === id)?.family.orphans ?? [];
      const children = [...childrenOf(id), ...newcomers];
      return byFamilyName(children).length === 1 ? [{ id, lastName: familyName(children) }] : [];
    });
}

function refsOf(pupils: readonly PlannedPupil[]): string[] {
  return pupils.map(({ ekId }) => pupilRef(ekId));
}

/** Those whose number is also another family's, in this export or in Klasso. */
function sharingTheirNumber(
  families: readonly Family[],
  homes: readonly Home[],
  parents: readonly KnownAccount[],
): PlannedPupil[] {
  return homes.flatMap(({ family, account }) => {
    const others = [
      ...families.filter((other) => other !== family).map(({ phone }) => phone),
      ...parents
        .filter((other) => !other.isClosed && other !== account)
        .map((other) => tunisianPhone(other.phone)),
    ];
    return others.includes(family.phone) ? family.orphans : [];
  });
}

/** The parents an import opened got the number of EducaKids: one of the two has changed. */
function withAnotherNumber(
  pupils: readonly PlannedPupil[],
  parents: readonly KnownAccount[],
): PlannedPupil[] {
  const open = new Map(parents.filter(({ isClosed }) => !isClosed).map((p) => [p.id, p]));
  return pupils.filter(({ phone, known }) => {
    const number = tunisianPhone(phone);
    const accounts = (known?.parentIds ?? []).flatMap((id) => open.get(id) ?? []);
    return (
      number !== null &&
      accounts.some(({ externalRef }) => externalRef?.startsWith(IMPORTED_REF)) &&
      accounts.every((account) => tunisianPhone(account.phone) !== number)
    );
  });
}

function shutOut(homes: readonly Home[]): PlannedPupil[] {
  return homes.flatMap(({ family, account }) => (account?.isClosed ? family.orphans : []));
}

/** The first import put together all the pupils of a number, « 00000000 » included. */
function accountsToReview(parents: readonly KnownAccount[], childrenOf: ChildrenOf): string[] {
  return parents
    .filter(({ isClosed, externalRef }) => !isClosed && externalRef?.startsWith(IMPORTED_REF))
    .filter(({ id, phone }) => {
      const children = childrenOf(id);
      const isFiller = tunisianPhone(phone) === null && children.length > 1;
      return isFiller || byFamilyName(children).length > 1;
    })
    .map(({ id }) => `compte ${id}`);
}
