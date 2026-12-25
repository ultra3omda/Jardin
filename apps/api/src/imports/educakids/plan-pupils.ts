import type { Sex } from '@prisma/client';

import type { ExportedPupil } from './export-files';
import { groupBy } from '../../common/group-by';
import { nameKey, type SplitName, splitRosterName } from './names';
import type { GroupsPlan } from './plan-groups';
import { changesOf, type PupilChanges } from './pupil-changes';
import { fileRef, pupilRef, type Remark, remarksOn } from './remarks';
import type { KnownPupil } from './school-snapshot';

export interface PupilsInput {
  rows: readonly ExportedPupil[];
  /** The pupils' names as the payments write them, first name first. */
  paymentNames: readonly string[];
  pupils: readonly KnownPupil[];
  classOf: GroupsPlan['classOf'];
  schoolYear: string;
  today: string;
  defaultSex: Sex | null;
  newId: () => string;
}

export interface NewPupil {
  id: string;
  ekId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: Sex;
  classId: string | null;
  classroom: string;
  enrollmentDate: string;
}

export interface PupilUpdate {
  id: string;
  ekId: string;
  before: KnownPupil;
  changes: PupilChanges;
}

/** A pupil of the export who is in Klasso, or will be. */
export interface PlannedPupil {
  id: string;
  ekId: string;
  lastName: string;
  /** As EducaKids has it. */
  phone: string;
  isNew: boolean;
  known: KnownPupil | null;
}

export interface PupilsPlan {
  pupils: PlannedPupil[];
  create: NewPupil[];
  update: PupilUpdate[];
  remarks: Remark[];
}

type RowPlan = { remarks: Remark[] } & Partial<{
  pupil: PlannedPupil;
  create: NewPupil;
  update: PupilUpdate;
}>;

/** Above this share of the pupils, a missing sex is a column that moved, not a missing cell. */
const LIKELY_WITHOUT_SEX = 0.05;
/** The oldest pupils of a primary school, those who repeated years included. */
const OLDEST_PUPIL = 15;
/** The first day of the school year, for want of a date in the export. */
const FIRST_DAY = '09-01';

export function planPupils(input: PupilsInput): PupilsPlan {
  const byId = groupBy(input.rows, ({ ekId }) => ekId);
  const rows = [...byId].flatMap(([ekId, [first]]) => (ekId !== null && first ? [first] : []));
  const recognise = recogniserOf(input.pupils, rows);
  const spellings = groupBy(input.paymentNames, nameKey);
  const isSexColumnLost =
    rows.filter(({ sex }) => sex === null).length > rows.length * LIKELY_WITHOUT_SEX;

  const plans = rows.map((row): RowPlan => {
    const name = splitRosterName(row.name, spellings.get(nameKey(row.name)));
    const known = recognise(row);
    return known
      ? planKnown(row, name, known, input, isSexColumnLost)
      : planNew(row, name, input, isSexColumnLost);
  });
  const pupils = plans.flatMap(({ pupil }) => pupil ?? []);
  return {
    pupils,
    create: plans.flatMap(({ create }) => create ?? []),
    update: plans.flatMap(({ update }) => update ?? []),
    remarks: [
      ...remarksOn('unusable-pupils', unusableRows(byId)),
      ...plans.flatMap(({ remarks }) => remarks),
      ...remarksOn('same-identity', lookalikes(rows)),
      ...remarksOnTheOthers(input.pupils, pupils),
    ],
  };
}

function planNew(
  row: ExportedPupil,
  name: SplitName,
  { classOf, schoolYear, today, defaultSex, newId }: PupilsInput,
  isSexColumnLost: boolean,
): RowPlan {
  const ref = pupilRef(row.ekId ?? '');
  const { birthDate } = row;
  const problem = problemOf(row, today);
  if (birthDate === null || problem) {
    return { remarks: remarksOn('unusable-pupils', [`${ref} (${problem})`]) };
  }
  const sex = row.sex ?? defaultSex;
  const isSexInDoubt = row.sex === null && (defaultSex === null || isSexColumnLost);
  const remarks = [
    ...remarksOn('unknown-sex', isSexInDoubt ? [ref] : []),
    ...remarksOn('default-sex', row.sex === null && !isSexInDoubt ? [ref] : []),
    ...remarksOn('guessed-names', name.isGuess ? [ref] : []),
    ...remarksOn('unlikely-birth-dates', isUnlikely(birthDate, schoolYear) ? [ref] : []),
  ];
  if (sex === null) return { remarks };

  const firstDay = `${schoolYear.slice(0, 4)}-${FIRST_DAY}`;
  const schoolClass = classOf(row.groupId);
  const create: NewPupil = {
    id: newId(),
    ekId: row.ekId ?? '',
    firstName: name.firstName,
    lastName: name.lastName,
    dateOfBirth: birthDate,
    sex,
    classId: schoolClass?.id ?? null,
    classroom: schoolClass?.name ?? '',
    enrollmentDate: birthDate > firstDay ? birthDate : firstDay,
  };
  const { id, ekId, lastName } = create;
  return {
    create,
    pupil: { id, ekId, lastName, phone: row.phone, isNew: true, known: null },
    remarks,
  };
}

function planKnown(
  row: ExportedPupil,
  name: SplitName,
  known: KnownPupil,
  { classOf, schoolYear }: PupilsInput,
  isSexColumnLost: boolean,
): RowPlan {
  const ekId = row.ekId ?? '';
  const ref = pupilRef(ekId);
  const pupil = { id: known.id, ekId, phone: row.phone, isNew: false, known };
  if (known.hasLeft) {
    return {
      pupil: { ...pupil, lastName: known.lastName },
      remarks: remarksOn('left-in-klasso', [ref]),
    };
  }
  const { changes, kept } = changesOf(known, row, name, classOf(row.groupId), schoolYear);
  const written = known.ekId === ekId ? changes : { externalRef: `ek-student-${ekId}`, ...changes };
  const isNameEdited = known.editedFields.has('firstName') || known.editedFields.has('lastName');
  return {
    pupil: { ...pupil, lastName: changes.lastName ?? known.lastName },
    ...(Object.keys(written).length > 0 && {
      update: { id: known.id, ekId, before: known, changes: written },
    }),
    remarks: [
      ...remarksOn('kept-by-hand', kept.length > 0 ? [`${ref} (${kept.join(', ')})`] : []),
      ...sexRemarks(row, known, isSexColumnLost),
      // An existing pupil entered by hand has the names the school gave them.
      ...remarksOn('guessed-names', name.isGuess && !isNameEdited && known.ekId ? [ref] : []),
    ],
  };
}

/** A known pupil keeps the sex of their file. Many rows without one: a column has moved. */
function sexRemarks(row: ExportedPupil, known: KnownPupil, isSexColumnLost: boolean): Remark[] {
  if (row.sex !== null) return [];
  const ref = pupilRef(row.ekId ?? '');
  if (isSexColumnLost) return remarksOn('unknown-sex', [ref]);
  return remarksOn('sex-to-check', known.editedFields.has('sex') ? [] : [ref]);
}

/**
 * The pupil a row is about: by the number of EducaKids, else by name and birth date
 * when only one file and one row can be meant. That is a child the school entered
 * by hand, or one EducaKids registered again under another number.
 */
function recogniserOf(
  pupils: readonly KnownPupil[],
  rows: readonly ExportedPupil[],
): (row: ExportedPupil) => KnownPupil | undefined {
  const byEkId = new Map(pupils.flatMap((pupil) => (pupil.ekId ? [[pupil.ekId, pupil]] : [])));
  const inExport = new Set(rows.map(({ ekId }) => ekId));
  const files = groupBy(
    pupils.filter(({ ekId, hasLeft }) => !hasLeft && !(ekId && inExport.has(ekId))),
    ({ firstName, lastName, dateOfBirth }) => identityOf(`${firstName} ${lastName}`, dateOfBirth),
  );
  const identityOfRow = ({ name, birthDate }: ExportedPupil) => identityOf(name, birthDate);
  const newRows = groupBy(
    rows.filter(({ ekId }) => !byEkId.has(ekId ?? '')),
    identityOfRow,
  );
  return (row) => {
    const byNumber = byEkId.get(row.ekId ?? '');
    if (byNumber) return byNumber;
    const [file, ...others] = files.get(identityOfRow(row)) ?? [];
    const isOnlyRow = newRows.get(identityOfRow(row))?.length === 1;
    return others.length === 0 && isOnlyRow ? file : undefined;
  };
}

function identityOf(name: string, birthDate: string | null): string {
  return `${nameKey(name)}|${birthDate}`;
}

function problemOf({ name, birthDate }: ExportedPupil, today: string): string {
  return [
    name === '' ? 'sans nom' : '',
    birthDate === null ? 'sans date de naissance' : '',
    birthDate !== null && birthDate > today ? 'date de naissance à venir' : '',
  ]
    .filter(Boolean)
    .join(', ');
}

function isUnlikely(birthDate: string, schoolYear: string): boolean {
  const age = Number(schoolYear.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return age < 0 || age > OLDEST_PUPIL;
}

/** The rows without a number, and the second row of a number: one child is one file. */
function unusableRows(byId: ReadonlyMap<string | null, ExportedPupil[]>): string[] {
  return [...byId].flatMap(([ekId, rows]) =>
    ekId === null
      ? rows.map(({ line }) => `ligne ${line} de students.json (sans numéro)`)
      : rows.slice(1).map(() => `${pupilRef(ekId)} (dans deux groupes)`),
  );
}

function lookalikes(rows: readonly ExportedPupil[]): string[] {
  const complete = rows.filter(({ name, birthDate }) => name !== '' && birthDate !== null);
  return [...groupBy(complete, ({ name, birthDate }) => identityOf(name, birthDate)).values()]
    .filter((alike) => alike.length > 1)
    .flat()
    .map(({ ekId }) => pupilRef(ekId ?? ''));
}

/** The pupils in the school the export says nothing about. */
function remarksOnTheOthers(
  pupils: readonly KnownPupil[],
  planned: readonly PlannedPupil[],
): Remark[] {
  const inExport = new Set(planned.map(({ id }) => id));
  const others = pupils.filter(({ id, hasLeft }) => !hasLeft && !inExport.has(id));
  return others.map((pupil) => ({
    code: pupil.ekId ? 'absent-pupils' : 'other-pupils',
    item: fileRef(pupil),
  }));
}
