import { type Prisma, StudentStatus, UserRole } from '@prisma/client';

import { type ClassRef, foldName, matchClass, schoolYearToday } from '../../classes/class-lookup';
import type { ReadLine } from '../../imports/read-rows';
import type { ImportTexts } from '../../imports/texts';
import { ImportVerdict } from '../dto/bulk-import.dto';
import type { PupilRow } from './import-row';

/** Everything needed to write a pupil who is not in the school yet. */
export interface NewPupil {
  row: PupilRow;
  schoolClass: ClassRef;
  parentUserId: string | null;
}

export interface ExaminedLine {
  line: number;
  /** As typed: how to find the line again in a spreadsheet. */
  name: string;
  verdict: ImportVerdict;
  messages: string[];
  /** Only with the verdict NEW. */
  newPupil?: NewPupil;
}

/** How to speak of the file to whoever sends it. */
export interface Wording {
  texts: ImportTexts;
  titleOf: (key: string) => string;
}

type Db = Pick<Prisma.TransactionClient, 'class' | 'student' | 'tenant' | 'user'>;

const KNOWN_PUPIL_SELECT = {
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  status: true,
  deletedAt: true,
  classId: true,
  classroom: true,
  parentRelations: { select: { parentUserId: true } },
} satisfies Prisma.StudentSelect;

type KnownPupil = Prisma.StudentGetPayload<{ select: typeof KNOWN_PUPIL_SELECT }>;

/** What the school already has, as far as the file is concerned. */
interface School {
  thisYear: string;
  classesByYear: Map<string, ClassRef[]>;
  parentByAddress: Map<string, string>;
  pupilByIdentity: Map<string, KnownPupil>;
  firstLineByIdentity: Map<string, number>;
}

/**
 * Says what would happen to every line, without writing anything. A pupil is
 * recognised by their names and birth date: importing a file again must not
 * enrol a whole school twice.
 */
export async function examinePupils(
  db: Db,
  tenantId: string,
  lines: readonly ReadLine<PupilRow>[],
  wording: Wording,
): Promise<ExaminedLine[]> {
  const school = await loadSchool(db, tenantId, lines);
  return lines.map((line) => examineLine(line, school, wording));
}

async function loadSchool(
  db: Db,
  tenantId: string,
  lines: readonly ReadLine<PupilRow>[],
): Promise<School> {
  const pupils = lines.flatMap((line) => ('data' in line ? [line] : []));
  const rows = pupils.map(({ data }) => data);
  const thisYear = await schoolYearToday(db, tenantId);
  const years = [...new Set(rows.map((row) => row.schoolYear || thisYear))];

  const classes = await db.class.findMany({
    where: { tenantId, schoolYear: { in: years }, deletedAt: null },
    select: { id: true, name: true, schoolYear: true },
  });
  const parents = await db.user.findMany({
    where: {
      tenantId,
      role: UserRole.PARENT,
      deletedAt: null,
      email: { in: [...new Set(rows.map((row) => row.parentEmail))] },
    },
    select: { id: true, email: true },
  });
  const known = await db.student.findMany({
    where: { tenantId, dateOfBirth: { in: rows.map((row) => row.dateOfBirth) } },
    select: KNOWN_PUPIL_SELECT,
    // The last one of a key wins: whoever is at the school comes after the archives.
    orderBy: { deletedAt: { sort: 'asc', nulls: 'last' } },
  });

  return {
    thisYear,
    classesByYear: new Map(
      years.map((year) => [year, classes.filter((item) => item.schoolYear === year)]),
    ),
    parentByAddress: new Map(parents.map(({ id, email }) => [email, id])),
    pupilByIdentity: new Map(known.map((pupil) => [identityOf(pupil), pupil])),
    // The last entry of a key wins: reversed, that is its first line.
    firstLineByIdentity: new Map(
      [...pupils].reverse().map(({ row, data }) => [identityOf(data), row]),
    ),
  };
}

function identityOf({
  firstName,
  lastName,
  dateOfBirth,
}: Pick<PupilRow, 'firstName' | 'lastName' | 'dateOfBirth'>): string {
  return [foldName(firstName), foldName(lastName), dateOfBirth.toISOString().slice(0, 10)].join(
    '|',
  );
}

function examineLine(
  read: ReadLine<PupilRow>,
  school: School,
  { texts, titleOf }: Wording,
): ExaminedLine {
  const { row: line, typed } = read;
  const name = [typed.firstName, typed.lastName].filter(Boolean).join(' ');
  const conclude = (
    verdict: ImportVerdict,
    messages: string[],
    newPupil?: NewPupil,
  ): ExaminedLine => ({ line, name, verdict, messages, ...(newPupil ? { newPupil } : {}) });

  if ('problems' in read) return conclude(ImportVerdict.ERROR, read.problems);

  const { data: row } = read;
  const identity = identityOf(row);
  const firstLine = school.firstLineByIdentity.get(identity);
  if (firstLine !== undefined && firstLine !== line) {
    return conclude(ImportVerdict.KNOWN, [texts.line.repeats(firstLine)]);
  }

  const year = row.schoolYear || school.thisYear;
  const schoolClass = matchClass(school.classesByYear.get(year) ?? [], row.classroom);
  const parentUserId = school.parentByAddress.get(row.parentEmail) ?? null;

  const known = school.pupilByIdentity.get(identity);
  if (known) {
    const remarks = remarksOn(known, schoolClass, parentUserId, texts);
    return conclude(ImportVerdict.KNOWN, remarks);
  }

  if (!schoolClass) {
    const remark = texts.pupil.noClass(row.classroom, year);
    return conclude(ImportVerdict.ERROR, [texts.titled(titleOf('classroom'), remark)]);
  }
  const messages = parentUserId ? [] : [texts.pupil.parentToCome];
  return conclude(ImportVerdict.NEW, messages, { row, schoolClass, parentUserId });
}

/**
 * What the file asks for and will not get: an import adds pupils, it never moves
 * them, nor gives back an access that the direction may have taken away.
 */
function remarksOn(
  known: KnownPupil,
  schoolClass: ClassRef | null,
  parentUserId: string | null,
  { pupil }: ImportTexts,
): string[] {
  if (known.deletedAt) return [pupil.archived];
  const remarks = [pupil.enrolled];
  if (known.status === StudentStatus.ALUMNI) remarks.push(pupil.hasLeft);
  else if (schoolClass && schoolClass.id !== known.classId) {
    remarks.push(known.classroom ? pupil.otherClass(known.classroom) : pupil.withoutClass);
  }
  const isLinked = known.parentRelations.some((link) => link.parentUserId === parentUserId);
  if (parentUserId && !isLinked) remarks.push(pupil.parentNotLinked);
  return remarks;
}
