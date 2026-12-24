import { BadRequestException } from '@nestjs/common';

import { foldName } from '../../classes/class-lookup';

/**
 * The columns of a pupils' file. A header is recognised by its key, which is what
 * the older templates use, by its French label, or by another usual wording,
 * whatever the case, the accents and the punctuation.
 */
export const IMPORT_COLUMNS = {
  firstName: { label: 'Prénom', isRequired: true, alsoCalled: ['Prénoms'] },
  lastName: { label: 'Nom', isRequired: true, alsoCalled: ['Nom de famille'] },
  dateOfBirth: { label: 'Date de naissance', isRequired: true, alsoCalled: ['Naissance', 'Né le'] },
  sex: { label: 'Sexe', isRequired: true, alsoCalled: ['Genre'] },
  classroom: { label: 'Classe', isRequired: true, alsoCalled: ['Groupe', 'Section'] },
  parentEmail: {
    label: 'Email parent',
    isRequired: true,
    alsoCalled: ['Email du parent', 'E-mail des parents', 'Adresse e-mail du parent'],
  },
  relationType: { label: 'Lien parent', isRequired: false, alsoCalled: ['Lien de parenté'] },
  schoolYear: { label: 'Année scolaire', isRequired: false, alsoCalled: [] },
  nationality: { label: 'Nationalité', isRequired: false, alsoCalled: [] },
  city: { label: 'Ville', isRequired: false, alsoCalled: [] },
  country: { label: 'Pays', isRequired: false, alsoCalled: [] },
  motherTongue: { label: 'Langue maternelle', isRequired: false, alsoCalled: [] },
  siblingsCount: { label: 'Frères et sœurs', isRequired: false, alsoCalled: ['Frères/sœurs'] },
} as const;

export type ImportField = keyof typeof IMPORT_COLUMNS;

/** The cells of one line, by field. A column the file does not have is an empty text. */
export type ImportCells = Record<ImportField, string>;

const FIELDS = Object.keys(IMPORT_COLUMNS) as ImportField[];

const FIELD_BY_HEADER = new Map(
  FIELDS.flatMap((field) => {
    const { label, alsoCalled } = IMPORT_COLUMNS[field];
    return [field, label, ...alsoCalled].map((name) => [foldName(name), field] as const);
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

  const missing = FIELDS.filter(
    (field) => IMPORT_COLUMNS[field].isRequired && position[field] === undefined,
  );
  if (missing.length > 0) {
    const labels = missing.map((field) => IMPORT_COLUMNS[field].label).join(', ');
    throw new BadRequestException({
      code: 'IMPORT_COLUMNS_MISSING',
      message: `Colonnes introuvables dans la première ligne du fichier : ${labels}.`,
    });
  }
  return { position, ignored };
}

export function toCells(cells: readonly string[], { position }: ColumnMap): ImportCells {
  return Object.fromEntries(
    FIELDS.map((field) => [field, cells[position[field] ?? -1] ?? '']),
  ) as ImportCells;
}
