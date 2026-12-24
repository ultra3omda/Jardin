import { createHash } from 'node:crypto';

import { z } from 'zod';

import { isUndeliverableEmail } from '../../common/email/undeliverable-address';
import { normalizeEmail } from '../../users/accounts/new-account';
import type { ExportedTeacher } from './export-files';
import { groupBy } from './group-by';
import { haveCommonWord, nameKey } from './names';
import { internationalPhone, isFiller, tunisianPhone } from './phone';
import { type Remark, remarksOn } from './remarks';
import type { KnownAccount, SchoolSnapshot } from './school-snapshot';
import { isMisspelling } from './spelling';

export interface NewTeacher {
  id: string;
  externalRef: string;
  firstName: string;
  lastName: string;
  email: string;
  /** False when the address was made up: nobody can sign in with it. */
  hasMailbox: boolean;
  phone: string | null;
}

export interface TeacherUpdate {
  id: string;
  externalRef?: string;
  email?: string;
}

export interface TeachersPlan {
  create: NewTeacher[];
  update: TeacherUpdate[];
  remarks: Remark[];
}

interface Person {
  row: ExportedTeacher;
  /** The same for one name, whatever the order and the spelling of its words. */
  name: string;
  cin: string | null;
  phone: string | null;
  email: string | null;
  /** How this person can be named in `externalRef`, the surest way first. */
  refs: string[];
}

type Recognised = ReadonlyMap<Person, KnownAccount | 'several'>;

const NO_MAILBOX = 'import.invalid';
/** The first import went on with the number of the identity card, as it is typed. */
const TEACHER_REF = 'ek-teacher-';
const PRINT_REF = `${TEACHER_REF}v2-`;
const PRINT_LENGTH = 32;
const CIN_LENGTH = 8;
/** A number typed as a number loses the zero it starts with. */
const CIN = /^\d{7,8}$/;
/** `User.phone` holds no more. */
const LONGEST_PHONE = 40;
const NO_FIRST_NAME = 'Enseignant';

export function planTeachers(
  rows: readonly ExportedTeacher[],
  school: Pick<SchoolSnapshot, 'teachers' | 'otherAddresses'>,
  newId: () => string,
): TeachersPlan {
  const { people, duplicates } = distinct(rows.map(toPerson));
  const found = recognise(people, school.teachers);
  const taken = new Set([
    ...school.otherAddresses,
    ...school.teachers.map(({ email }) => normalizeEmail(email)),
  ]);
  const strangers = people.filter((person) => !isAccount(found.get(person)));
  const conflicts = strangers.flatMap((person) => {
    const problem = problemOf(person, found, taken);
    return problem ? [{ person, item: `${person.row.ref} (${problem})` }] : [];
  });
  const create = strangers
    .filter((stranger) => !conflicts.some(({ person }) => person === stranger))
    .map((person) => ({ person, teacher: newTeacher(person, newId()) }));
  const known = people.flatMap((person) => {
    const account = found.get(person);
    return isAccount(account) ? [{ person, account }] : [];
  });

  return {
    create: create.map(({ teacher }) => teacher),
    update: known.flatMap(({ person, account }) => updateOf(person, account, taken) ?? []),
    remarks: [
      ...remarksOn(
        'teacher-conflicts',
        conflicts.map(({ item }) => item),
      ),
      ...remarksOn(
        'duplicate-teachers',
        duplicates.map(({ row }) => row.ref),
      ),
      ...remarksOn(
        'teachers-without-address',
        create.filter(({ teacher }) => !teacher.hasMailbox).map(({ person }) => person.row.ref),
      ),
      ...remarksOn(
        'closed-teachers',
        known.filter(({ account }) => account.isClosed).map(({ person }) => person.row.ref),
      ),
      ...remarksOn('absent-teachers', absentTeachers(school.teachers, found)),
    ],
  };
}

function toPerson(row: ExportedTeacher): Person {
  const name = nameKey(`${row.firstName} ${row.lastName}`);
  const cin = cinOf(row.cin);
  const phone = tunisianPhone(row.phone);
  const email = mailboxOf(row.email);
  return {
    row,
    name,
    cin,
    phone,
    email,
    refs: [
      ...(cin ? [refOf('cin', cin)] : []),
      // A phone or an address can be the school's, typed for everybody: the name goes with it.
      ...(phone ? [refOf('phone', phone, name)] : []),
      ...(email ? [refOf('email', email, name)] : []),
      refOf('name', name, row.birthDate ?? ''),
    ],
  };
}

/**
 * Names a person without writing their identity number down. Out of sight, not secret:
 * somebody who has the database can try the hundred million numbers.
 */
function refOf(...identity: readonly string[]): string {
  const print = createHash('sha256').update(JSON.stringify(identity)).digest('hex');
  return PRINT_REF + print.slice(0, PRINT_LENGTH);
}

function cinOf(text: string): string | null {
  const cin = CIN.test(text) ? text.padStart(CIN_LENGTH, '0') : '';
  return cin === '' || isFiller(cin) ? null : cin;
}

function mailboxOf(text: string): string | null {
  const email = normalizeEmail(text);
  return z.string().email().safeParse(email).success && !isUndeliverableEmail(email) ? email : null;
}

/** Each person once, and no address that several of them share. */
function distinct(rows: readonly Person[]): { people: Person[]; duplicates: Person[] } {
  const people = rows.filter(
    (person, index) => !rows.slice(0, index).some((earlier) => isSamePerson(person, earlier)),
  );
  const byAddress = groupBy(people, ({ email }) => email);
  return {
    people: people.map((person) =>
      byAddress.get(person.email)?.length === 1 ? person : { ...person, email: null },
    ),
    duplicates: rows.filter((person) => !people.includes(person)),
  };
}

function isSamePerson(one: Person, other: Person): boolean {
  if (one.cin && other.cin) return one.cin === other.cin;
  const pairs = [
    [one.phone, other.phone],
    [one.email, other.email],
    [one.row.birthDate, other.row.birthDate],
  ];
  const isContradicted = pairs.some(([a, b]) => a && b && a !== b);
  return one.name !== '' && one.name === other.name && !isContradicted;
}

/** From the surest sign to the weakest: what one sign has found is out of reach of the next. */
const SIGNS: readonly ((person: Person, account: KnownAccount) => boolean)[] = [
  hasTheirRef,
  ({ email, name }, account) =>
    email === normalizeEmail(account.email) && haveCommonWord(name, nameOf(account)),
  // A number can be the school's, or a sister's: less than an address says who somebody is.
  ({ phone, name }, account) =>
    phone !== null &&
    phone === tunisianPhone(account.phone) &&
    isMisspelling(name, nameOf(account)),
  ({ name }, account) => name !== '' && name === nameOf(account),
];

function recognise(people: readonly Person[], accounts: readonly KnownAccount[]): Recognised {
  return SIGNS.reduce<Recognised>((found, isTheirs) => {
    const taken = [...found.values()];
    const matches = people
      .filter((person) => !found.has(person))
      .map((person) => {
        const theirs = accounts.filter((a) => !taken.includes(a) && isTheirs(person, a));
        const open = theirs.filter(({ isClosed }) => !isClosed);
        return { person, theirs: open.length > 0 ? open : theirs };
      })
      .filter(({ theirs }) => theirs.length > 0);
    const claims = matches.flatMap(({ theirs }) => theirs);
    return new Map([
      ...found,
      ...matches.map(({ person, theirs }): [Person, KnownAccount | 'several'] => {
        const [account] = theirs;
        const isSure =
          theirs.length === 1 && claims.filter((claim) => claim === account).length === 1;
        return [person, account && isSure ? account : 'several'];
      }),
    ]);
  }, new Map());
}

function hasTheirRef({ refs, cin, phone, name }: Person, account: KnownAccount): boolean {
  const { externalRef } = account;
  if (!externalRef?.startsWith(TEACHER_REF)) return false;
  if (refs.includes(externalRef)) return true;
  const typed = externalRef.slice(TEACHER_REF.length);
  return (
    (cin !== null && cinOf(typed) === cin) ||
    (phone !== null && tunisianPhone(typed) === phone && nameOf(account) === name)
  );
}

function nameOf({ firstName, lastName }: KnownAccount): string {
  return nameKey(`${firstName} ${lastName}`);
}

function isAccount(match: KnownAccount | 'several' | undefined): match is KnownAccount {
  return match !== undefined && match !== 'several';
}

function problemOf(person: Person, found: Recognised, taken: ReadonlySet<string>): string | null {
  if (person.name === '') return 'sans nom';
  if (found.get(person) === 'several') return 'plusieurs comptes de ce nom';
  // An address serves once in a school: a second account could not have it.
  return person.email && taken.has(person.email) ? 'adresse e-mail d’un autre compte' : null;
}

function newTeacher({ row, phone, email, refs }: Person, id: string): NewTeacher {
  const typedPhone = row.phone !== '' && row.phone.length <= LONGEST_PHONE ? row.phone : null;
  return {
    id,
    externalRef: refs[0] ?? PRINT_REF,
    firstName: row.firstName || NO_FIRST_NAME,
    lastName: row.lastName,
    email: email ?? `teacher-${id}@${NO_MAILBOX}`,
    hasMailbox: email !== null,
    phone: phone ? internationalPhone(phone) : typedPhone,
  };
}

/**
 * The school may have corrected the rest without leaving a trace of it. An address
 * where nobody can be reached is all it could not correct.
 */
function updateOf(
  { refs: [ref], email }: Person,
  account: KnownAccount,
  taken: ReadonlySet<string>,
): TeacherUpdate | null {
  if (account.isClosed) return null;
  const canHaveIt = email !== null && isUndeliverableEmail(account.email) && !taken.has(email);
  const changes = {
    ...(!account.externalRef?.startsWith(PRINT_REF) && { externalRef: ref }),
    ...(canHaveIt && { email }),
  };
  return Object.keys(changes).length > 0 ? { id: account.id, ...changes } : null;
}

function absentTeachers(accounts: readonly KnownAccount[], found: Recognised): string[] {
  const present = [...found.values()];
  return accounts
    .filter(({ isClosed, externalRef }) => !isClosed && externalRef?.startsWith(TEACHER_REF))
    .filter((account) => !present.includes(account))
    .map(({ id }) => `compte ${id}`);
}
