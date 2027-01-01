/** The accounts, the classes and the pupils of a demo school. */
import { UserRole } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { withoutAccess } from '../../../src/users/accounts/without-access';
import { addMonths, instantAt } from '../demo-clock';
import {
  addressOf,
  AGE_OF_LEVEL,
  DEMO_PARENT,
  fatherKey,
  motherAddress,
  motherKey,
  type DemoPupil,
  type DemoSchool,
  type FamilyPlan,
} from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';

/** No Tunisian number starts with a zero: nobody can be called by mistake. */
export const phoneNumber = (line: number): string => `+216 00 000 ${String(line).padStart(3, '0')}`;

const FIRST_TEAM_LINE = 10;
const FIRST_MOTHER_LINE = 100;
const FIRST_FATHER_LINE = 200;

/** Who to call in an emergency: the father if there is one, the school calls the mother first. */
export function emergencyContactOf(
  { plan }: DemoSchool,
  { lastName }: DemoPupil,
): { name: string; phone: string } {
  const position = plan.families.findIndex((family) => family.lastName === lastName);
  const { mother, father } = plan.families[position];
  return father
    ? { name: `${father} ${lastName}, son père`, phone: phoneNumber(FIRST_FATHER_LINE + position) }
    : { name: `${mother} ${lastName}, sa mère`, phone: phoneNumber(FIRST_MOTHER_LINE + position) };
}

/** Everybody but the eight accounts of the demo buttons, which are never deleted. */
export function peopleRows(school: DemoSchool, passwordHash: string): SchoolRows {
  return {
    User: accountRows(school, passwordHash),
    Class: school.classes.map(({ id, name, level }) => ({
      id,
      name,
      level,
      schoolYear: school.clock.schoolYear,
    })),
    Student: school.classes.flatMap(({ pupils }) =>
      pupils.map((pupil, i) => studentRow(school, pupil, i)),
    ),
    ParentStudent: school.plan.families.flatMap((family, i) => linkRows(school, family, i)),
  };
}

type AccountRow = RowOf<'User'>;

function accountRows(school: DemoSchool, passwordHash: string): AccountRow[] {
  const { clock, plan, slug } = school;
  const account = (
    key: string,
    who: Pick<AccountRow, 'firstName' | 'lastName' | 'role'>,
    line: number,
  ): AccountRow => ({
    id: school.accountId(key),
    email: addressOf(slug, key),
    passwordHash,
    ...who,
    phone: phoneNumber(line),
    emailVerifiedAt: instantAt(clock.terms[0].startDate, '09:00'),
    createdAt: instantAt(clock.terms[0].startDate, '09:00'),
  });

  const team = plan.team.map(({ key, firstName, lastName, role, hasNoAccess }, i) => {
    const person = account(key, { firstName, lastName, role }, FIRST_TEAM_LINE + i);
    return hasNoAccess ? { ...person, ...withoutAccess(person.id) } : person;
  });
  const parents = plan.families.flatMap((family, i) => {
    const { lastName, mother, father } = family;
    const parent = (firstName: string) => ({ firstName, lastName, role: UserRole.PARENT });
    const key = motherKey(family, i);
    const ofMother = {
      ...account(key, parent(mother), FIRST_MOTHER_LINE + i),
      email: motherAddress(school, i),
      ...(family.hasNoEmail && { emailVerifiedAt: null }),
    };
    return [
      ...(key === DEMO_PARENT ? [] : [ofMother]),
      ...(father ? [account(fatherKey(family), parent(father), FIRST_FATHER_LINE + i)] : []),
    ];
  });
  return [...team, ...parents];
}

/** Children of a level are born in one year, spread over its months. */
function birthDay({ level }: DemoPupil, position: number, schoolYear: string): string {
  const year = Number(schoolYear.slice(0, 4)) - AGE_OF_LEVEL[level];
  const month = ((position * 5 + 2) % 12) + 1;
  const day = ((position * 11) % 28) + 1;
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

const TOWNS = ['Tunis', 'Ariana', 'La Marsa', 'Ben Arous', 'Le Bardo'];

function studentRow(school: DemoSchool, pupil: DemoPupil, position: number): RowOf<'Student'> {
  const { clock, plan } = school;
  const position0 = plan.families.findIndex(({ lastName }) => lastName === pupil.lastName);
  const family = plan.families[position0];
  const firstYear = AGE_OF_LEVEL[school.classes[0].level];
  const yearsHere = AGE_OF_LEVEL[pupil.level] - firstYear;
  return {
    id: pupil.id,
    firstName: pupil.firstName,
    lastName: pupil.lastName,
    dateOfBirth: toDateColumn(birthDay(pupil, position, clock.schoolYear)),
    sex: pupil.sex,
    nationality: 'TN',
    classroom: pupil.className,
    classId: pupil.classId,
    enrollmentDate: toDateColumn(addMonths(clock.terms[0].startDate, -12 * yearsHere)),
    parentEmail: motherAddress(school, position0),
    siblingsCount: family.children.length - 1,
    city: TOWNS[position0 % TOWNS.length],
    country: 'TN',
    motherTongue: 'ar',
  };
}

/** One parent to call first for each child, never two. */
function linkRows(
  school: DemoSchool,
  family: FamilyPlan,
  position: number,
): RowOf<'ParentStudent'>[] {
  const mother = motherKey(family, position);
  return family.children.flatMap(({ firstName }) => {
    const studentId = school.rowId('stu', firstName, family.lastName);
    const link = (key: string, relationType: 'MOTHER' | 'FATHER') => ({
      id: school.rowId('link', key, firstName),
      parentUserId: school.accountId(key),
      studentId,
      relationType,
      isPrimaryContact: relationType === 'MOTHER',
    });
    return [link(mother, 'MOTHER'), ...(family.father ? [link(fatherKey(family), 'FATHER')] : [])];
  });
}
