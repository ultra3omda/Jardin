import {
  STUDENT_IMPORT_FIELDS,
  STUDENT_IMPORT_HEADINGS,
  SUPPORTED_LOCALES,
  type StudentImportField,
} from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';

import { foldName } from '../../classes/class-lookup';

export type ImportField = StudentImportField;

/** The names this file is spoken of with, in what the API writes itself. */
export const IMPORT_LABELS = STUDENT_IMPORT_HEADINGS.fr;

/** What a pupil cannot be enrolled without. */
export const REQUIRED_FIELDS: ReadonlySet<ImportField> = new Set<ImportField>([
  'firstName',
  'lastName',
  'dateOfBirth',
  'sex',
  'classroom',
  'parentEmail',
]);

/** Other usual wordings of the headings of the model. */
const ALSO_CALLED: Partial<Record<ImportField, readonly string[]>> = {
  firstName: ['Prénoms', 'Given name', 'Nombres', 'الاسم الأول'],
  lastName: ['Nom de famille', 'Surname', 'Family name', 'Apellido', 'اسم العائلة'],
  dateOfBirth: ['Naissance', 'Né le', 'Birth date', 'تاريخ الميلاد'],
  sex: ['Genre', 'Gender', 'Género'],
  classroom: ['Groupe', 'Section', 'Group', 'Grupo', 'المجموعة', 'الفصل'],
  parentEmail: [
    'Email du parent',
    'E-mail des parents',
    'Adresse e-mail du parent',
    "Parent's email",
    'Correo del padre o la madre',
    'البريد الإلكتروني للوليّ',
  ],
  relationType: ['Lien de parenté'],
  city: ['City'],
  siblingsCount: ['Frères/sœurs', 'Siblings', 'Hermanos'],
};

/** The cells of one line, by field. A column the file does not have is an empty text. */
export type ImportCells = Record<ImportField, string>;

/**
 * A header is recognised by its key, which is what the older templates use, by its name in the
 * model of any language, or by another usual wording, whatever the case, the accents and the
 * punctuation.
 */
const FIELD_BY_HEADER = new Map(
  STUDENT_IMPORT_FIELDS.flatMap((field) => {
    const headings = SUPPORTED_LOCALES.map((locale) => STUDENT_IMPORT_HEADINGS[locale][field]);
    return [field, ...headings, ...(ALSO_CALLED[field] ?? [])].map(
      (name) => [foldName(name), field] as const,
    );
  }),
);

export interface ColumnMap {
  /** Where each field is on a line. */
  position: Partial<Record<ImportField, number>>;
  /** Headers nothing is read from: said, rather than dropped in silence. */
  ignored: string[];
}

/** Reads the header line, or explains which columns it lacks. */
export function readHeader(headers: readonly string[]): ColumnMap {
  const position: ColumnMap['position'] = {};
  const ignored: string[] = [];
  headers.forEach((header, index) => {
    const field = FIELD_BY_HEADER.get(foldName(header));
    if (field && position[field] === undefined) position[field] = index;
    else if (header) ignored.push(header);
  });

  const missing = STUDENT_IMPORT_FIELDS.filter(
    (field) => REQUIRED_FIELDS.has(field) && position[field] === undefined,
  );
  if (missing.length > 0) {
    const labels = missing.map((field) => IMPORT_LABELS[field]).join(', ');
    throw new BadRequestException({
      code: 'IMPORT_COLUMNS_MISSING',
      message: `Colonnes introuvables dans la première ligne du fichier : ${labels}.`,
      columns: missing,
    });
  }
  return { position, ignored };
}

export function toCells(cells: readonly string[], { position }: ColumnMap): ImportCells {
  return Object.fromEntries(
    STUDENT_IMPORT_FIELDS.map((field) => [field, cells[position[field] ?? -1] ?? '']),
  ) as ImportCells;
}
