import { type Prisma, StudentStatus, UserRole } from '@prisma/client';

import { type ClassRef, foldName, matchClass, schoolYearToday } from '../../classes/class-lookup';
import { ImportVerdict } from '../dto/bulk-import.dto';
import type { PupilRow, ReadRow } from './import-row';

/** A line of the file, once read. `name` is how to find it again in a spreadsheet. */
export interface ReadLine {
  line: number;
  name: string;
  read: ReadRow;
}

/** Everything needed to write a pupil who is not in the school yet. */
export interface NewPupil {
  row: PupilRow;
  schoolClass: ClassRef;
  parentUserId: string | null;
}

export interface ExaminedLine {
  line: number;
  name: string;
  verdict: ImportVerdict;
  messages: string[];
  /** Only with the verdict NEW. */
  newPupil?: NewPupil;
}

type Db = Pick<Prisma.TransactionClient, 'class' | 'student' | 'tenant' | 'user'>;

const KNOWN_PUPIL_SELECT = {
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  status: true,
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
  lines: readonly ReadLine[],
): Promise<ExaminedLine[]> {
  const school = await loadSchool(db, tenantId, lines);
  return lines.map((line) => examineLine(line, school));
}

async function loadSchool(db: Db, tenantId: string, lines: readonly ReadLine[]): Promise<School> {
  const pupils = lines.flatMap(({ line, read }) =>
    'pupil' in read ? [{ line, row: read.pupil }] : [],
  );
  const rows = pupils.map(({ row }) => row);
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
    where: { tenantId, deletedAt: null, dateOfBirth: { in: rows.map((row) => row.dateOfBirth) } },
    select: KNOWN_PUPIL_SELECT,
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
      [...pupils].reverse().map(({ line, row }) => [identityOf(row), line]),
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

function examineLine({ line, name, read }: ReadLine, school: School): ExaminedLine {
  const conclude = (
    verdict: ImportVerdict,
    messages: string[],
    newPupil?: NewPupil,
  ): ExaminedLine => ({ line, name, verdict, messages, ...(newPupil ? { newPupil } : {}) });

  if ('problems' in read) return conclude(ImportVerdict.ERROR, read.problems);

  const { pupil: row } = read;
  const identity = identityOf(row);
  const firstLine = school.firstLineByIdentity.get(identity);
  if (firstLine !== undefined && firstLine !== line) {
    return conclude(ImportVerdict.KNOWN, [
      `Même élève qu'à la ligne ${firstLine} : cette ligne est ignorée.`,
    ]);
  }

  const year = row.schoolYear || school.thisYear;
  const schoolClass = matchClass(school.classesByYear.get(year) ?? [], row.classroom);
  const parentUserId = school.parentByAddress.get(row.parentEmail) ?? null;

  const known = school.pupilByIdentity.get(identity);
  if (known) return conclude(ImportVerdict.KNOWN, remarksOn(known, schoolClass, parentUserId));

  if (!schoolClass) {
    return conclude(ImportVerdict.ERROR, [
      `Classe : « ${row.classroom} » n'existe pas pour l'année ${year}.`,
    ]);
  }
  const messages = parentUserId
    ? []
    : [
        "Aucun compte parent n'a cette adresse : l'élève lui sera rattaché quand le compte sera créé.",
      ];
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
): string[] {
  const remarks = ['Déjà inscrit : rien ne change.'];
  if (known.status === StudentStatus.ALUMNI) {
    remarks.push("Cet élève a quitté l'école : réinscrivez-le depuis sa fiche.");
  } else if (schoolClass && schoolClass.id !== known.classId) {
    const place = known.classroom ? `en ${known.classroom}` : 'sans classe';
    remarks.push(`Il est aujourd'hui ${place} : changez sa classe depuis sa fiche.`);
  }
  const isLinked = known.parentRelations.some((link) => link.parentUserId === parentUserId);
  if (parentUserId && !isLinked) {
    remarks.push("Ce parent n'est pas rattaché à l'élève : ajoutez-le depuis sa fiche.");
  }
  return remarks;
}
