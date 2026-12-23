import type { Sex } from '@prisma/client';

import type { ClassRef } from '../../classes/class-lookup';
import type { ExportedPupil } from './export-files';
import { foldWords, nameKey, type SplitName } from './names';
import type { KnownPupil } from './school-snapshot';

/** What an import may write on the file of a pupil who is already there. */
export type PupilChanges = Partial<{
  externalRef: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: Sex;
  classId: string;
  classroom: string;
}>;

/** What EducaKids says otherwise than Klasso. */
interface Difference {
  /** How the report calls it. */
  label: string;
  changes: PupilChanges;
  /** Klasso wins: somebody of the school wrote what it says. */
  isKept: boolean;
}

/**
 * EducaKids is followed for what nobody touched in Klasso since the last import.
 * What the school corrected stays, and `kept` names it.
 */
export function changesOf(
  pupil: KnownPupil,
  row: ExportedPupil,
  name: SplitName,
  schoolClass: ClassRef | null,
  schoolYear: string,
): { changes: PupilChanges; kept: string[] } {
  const differences = [
    nameDifference(pupil, row, name),
    row.birthDate !== null && row.birthDate !== pupil.dateOfBirth
      ? difference(pupil, 'date de naissance', { dateOfBirth: row.birthDate })
      : null,
    row.sex !== null && row.sex !== pupil.sex ? difference(pupil, 'sexe', { sex: row.sex }) : null,
    classDifference(pupil, schoolClass, schoolYear),
  ].filter((item): item is Difference => item !== null);

  return {
    changes: Object.assign(
      {},
      ...differences.filter(({ isKept }) => !isKept).map(({ changes }) => changes),
    ) as PupilChanges,
    kept: differences.filter(({ isKept }) => isKept).map(({ label }) => label),
  };
}

function difference(pupil: KnownPupil, label: string, changes: PupilChanges): Difference {
  const isKept = Object.keys(changes).some((field) => pupil.editedFields.has(field));
  return { label, changes, isKept };
}

/** The same words cut elsewhere are only a correction when the cut is certain. */
function nameDifference(pupil: KnownPupil, row: ExportedPupil, name: SplitName): Difference | null {
  const { firstName, lastName, isGuess } = name;
  const isSameName = nameKey(row.name) === nameKey(`${pupil.firstName} ${pupil.lastName}`);
  const isSameCut = foldWords(firstName).join('') === foldWords(pupil.firstName).join('');
  if (isSameName && (isGuess || isSameCut)) return null;
  return row.name === '' ? null : difference(pupil, 'nom', { firstName, lastName });
}

/**
 * A new year is a new class, whoever chose the former one. Within the year, a class
 * chosen in Klasso stays; and nobody is ever sent back to a year already left.
 */
function classDifference(
  pupil: KnownPupil,
  schoolClass: ClassRef | null,
  schoolYear: string,
): Difference | null {
  if (!schoolClass || schoolClass.id === pupil.classId) return null;
  const changes = { classId: schoolClass.id, classroom: schoolClass.name };
  const { classYear } = pupil;
  if (classYear !== null && classYear !== schoolYear) {
    return { label: 'classe', changes, isKept: classYear > schoolYear };
  }
  return difference(pupil, 'classe', changes);
}
