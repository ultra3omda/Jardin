import { RelationType, Sex } from '@prisma/client';
import { z } from 'zod';

import type { CellReader } from '../../imports/cell-reader';

const ISO_DAY = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const FRENCH_DAY = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

const MAX_NAME = 100;
const MAX_CLASS_NAME = 50;
/** Nurseries and primary schools: older than this, the year was mistyped. */
const MAX_AGE_YEARS = 20;
const MAX_SIBLINGS = 20;
/** The birth year of the pupil given as an example. */
const EXAMPLE_BIRTH_YEAR = 2018;

/** `2018-09-15` or `15/09/2018`; `null` for anything else and for the days that do not exist. */
export function parseDay(text: string): Date | null {
  const iso = ISO_DAY.exec(text);
  const french = FRENCH_DAY.exec(text);
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]].map(Number)
    : [french?.[3], french?.[2], french?.[1]].map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? date : null;
}

function isPlausibleBirth(date: Date, today = new Date()): boolean {
  const oldest = new Date(today);
  oldest.setUTCFullYear(oldest.getUTCFullYear() - MAX_AGE_YEARS);
  return date <= today && date >= oldest;
}

const birthDate = (read: CellReader) =>
  read.cell(
    (text) => {
      const date = parseDay(text);
      return date && isPlausibleBirth(date) ? date : null;
    },
    (text) =>
      parseDay(text)
        ? read.texts.cell.checkYear(text)
        : read.texts.cell.notADay(text, EXAMPLE_BIRTH_YEAR),
  );

/** The words of the models are read in every language; these are the others people type. */
const sex = (read: CellReader) =>
  read.oneOf(({ words }) => words.sexes, {
    [Sex.M]: ['Masculin', 'Garçon', 'G', 'H', 'Male', 'Boy', 'Masculino', 'Niño', 'ولد'],
    [Sex.F]: ['Féminin', 'Fille', 'Female', 'Girl', 'Femenino', 'Niña', 'بنت'],
  });

const relationType = (read: CellReader) =>
  read.oneOf(({ words }) => words.relations, {
    [RelationType.FATHER]: ['Papa', 'أب'],
    [RelationType.MOTHER]: ['Maman', 'أم'],
    [RelationType.LEGAL_GUARDIAN]: [
      ...['Tuteur', 'Tutrice', 'Tutrice légale', 'Guardian', 'Tutor', 'Tutora', 'Tutora legal'],
      ...['الوصيّ', 'وصيّ'],
    ],
    [RelationType.OTHER]: ['Otra'],
  });

const orNothing = <T>(cell: z.ZodType<T, z.ZodTypeDef, string>) => cell.nullable().default(null);

export const pupilRow = (read: CellReader) =>
  z.object({
    firstName: read.words(MAX_NAME),
    lastName: read.words(MAX_NAME),
    dateOfBirth: birthDate(read),
    sex: sex(read),
    classroom: read.words(MAX_CLASS_NAME),
    parentEmail: read.emailAddress(),
    relationType: relationType(read).default(RelationType.OTHER),
    /** The running year when the file does not say. */
    schoolYear: read.schoolYear().optional(),
    nationality: orNothing(read.twoLetters('TN').transform((code) => code.toUpperCase())),
    city: orNothing(read.words(MAX_NAME)),
    country: orNothing(read.twoLetters('TN').transform((code) => code.toUpperCase())),
    motherTongue: orNothing(read.twoLetters('ar').transform((code) => code.toLowerCase())),
    siblingsCount: read.wholeNumber(0, MAX_SIBLINGS).default('0'),
  });

/** A pupil as described by a line. */
export type PupilRow = z.output<ReturnType<typeof pupilRow>>;
