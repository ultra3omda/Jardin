import type { StudentImportField } from '@ecole-saas/shared';
import type { MealRegime, RelationType, Sex, TransportDirection, UserRole } from '@prisma/client';

/** How a column is called, and what the first line of the model shows in it. */
export interface ColumnTexts {
  label: string;
  example: string;
  /** What it expects, when its name does not say it. */
  hint?: string;
}

interface ListOf<Column extends string> {
  label: string;
  columns: Record<Column, ColumnTexts>;
}

type PersonColumn = 'email' | 'firstName' | 'lastName';
type BusLineColumn =
  | 'capacity'
  | 'departureTime'
  | 'driverName'
  | 'driverPhone'
  | 'name'
  | 'returnTime'
  | 'vehiclePlate';

/** Every list a file can be imported into. */
export interface ListTexts {
  parents: ListOf<PersonColumn>;
  teachers: ListOf<PersonColumn>;
  staff: ListOf<PersonColumn>;
  classes: ListOf<'level' | 'name' | 'schoolYear'>;
  subjects: ListOf<'code' | 'coefficient' | 'emoji' | 'levels' | 'name'>;
  'grade-periods': ListOf<'endDate' | 'name' | 'schoolYear' | 'startDate'>;
  students: ListOf<StudentImportField>;
  'meal-plans': ListOf<'active' | 'allergies' | 'regime' | 'student'>;
  'bus-routes': ListOf<BusLineColumn>;
  'transport-assignments': ListOf<'direction' | 'route' | 'student'>;
}

export type ListId = keyof ListTexts;

/** The words that a cell may hold, as the model writes them. */
export interface CellWords {
  sexes: Record<Sex, string>;
  relations: Record<RelationType, string>;
  regimes: Record<MealRegime, string>;
  directions: Record<TransportDirection, string>;
}

/** What is wrong with a cell, said after the title of its column: « Départ : à remplir ». */
export interface CellTexts {
  toFill: string;
  tooLong: (max: number) => string;
  /** `expected` is the list of the words it takes. */
  unknown: (typed: string, expected: string) => string;
  yesOrNo: string;
  number: (min: number, max: number) => string;
  notATime: (typed: string) => string;
  /** `year` is the one of the examples. */
  notADay: (typed: string, year: number) => string;
  checkYear: (typed: string) => string;
  notASchoolYear: (typed: string) => string;
  notAnEmail: (typed: string) => string;
  twoLetters: (example: string) => string;
  tooManyLevels: (max: number, length: number) => string;
  spreadsheetError: (typed: string) => string;
  endsTooSoon: string;
}

/** What is said of a whole line. */
export interface LineTexts {
  shifted: (cells: number, expected: number) => string;
  /** It names again what an earlier line named, and is left out. */
  repeats: (earlier: number) => string;
  /** The same, where only the person can tell which of the two lines is right. */
  onlyOne: (earlier: number) => string;
}

/** What the school already has, and that an import leaves as it is. */
export interface KnownTexts {
  otherLevel: (name: string, level: string) => string;
  otherSettings: (name: string) => string;
  otherDates: (name: string) => string;
  subjectComesBack: (name: string) => string;
}

/** Names that lead to nobody, or to several. */
export interface NameTexts {
  noPupil: (typed: string) => string;
  severalPupils: (typed: string) => string;
  noBusLine: (typed: string) => string;
  severalBusLines: (typed: string) => string;
}

/** An allergy that is lost or changed must be seen before the import, not after. */
export interface AllergyTexts {
  /** The word that says that there is none, and erases what was written. */
  none: string;
  added: (written: string) => string;
  erased: (written: string) => string;
  changed: (before: string, after: string) => string;
  kept: (written: string, typed: string) => string;
  forgotten: (written: string) => string;
}

export interface PupilTexts {
  noClass: (typed: string, year: string) => string;
  parentToCome: string;
  enrolled: string;
  archived: string;
  hasLeft: string;
  otherClass: (name: string) => string;
  withoutClass: string;
  parentNotLinked: string;
}

/** People of the file who get no account, and why. */
export interface PersonTexts {
  repeated: (email: string) => string;
  closed: (email: string) => string;
  taken: (email: string) => string;
  /** The same, when it is known what the person already is in the school. */
  takenAs: (email: string, role: string) => string;
  roles: Partial<Record<UserRole, string>>;
}

/** Why nothing is read of a whole file. */
export interface RefusalTexts {
  CSV_TOO_LARGE: (values: { megabytes: number }) => string;
  FILE_TOO_LARGE: (values: { megabytes: number }) => string;
  CSV_TOO_MANY_ROWS: (values: { max: number }) => string;
  TOO_MANY_ROWS: (values: { max: number }) => string;
  EMPTY_FILE: () => string;
  FILE_REQUIRED: () => string;
  IMPORT_FILE_UNREADABLE: () => string;
  XLSX_PARSE_ERROR: () => string;
  IMPORT_FILE_TOO_HEAVY: () => string;
  IMPORT_CELLS_IN_ERROR: (values: { cells: string[]; others: number }) => string;
  IMPORT_COLUMNS_MISSING: (values: { columns: string[] }) => string;
  IMPORT_BUSY: () => string;
  IMPORT_FAILED: () => string;
  DEMO_SCHOOL_LIMIT: (values: { max: number }) => string;
}

/** Everything that is said about a file to import, in one language. */
export interface ImportTexts {
  isRightToLeft: boolean;
  lists: ListTexts;
  /** The second sheet of a model, which tells what each column expects. */
  help: {
    sheet: string;
    column: string;
    required: string;
    expected: string;
    yes: string;
    no: string;
  };
  words: CellWords;
  /** « Matin, Soir ou Aller-retour » */
  either: (words: readonly string[]) => string;
  /** « Départ : à remplir » */
  titled: (title: string, remark: string) => string;
  /** Between two things to correct on one line. */
  separator: string;
  cell: CellTexts;
  line: LineTexts;
  known: KnownTexts;
  name: NameTexts;
  allergy: AllergyTexts;
  pupil: PupilTexts;
  person: PersonTexts;
  refusal: RefusalTexts;
}

/** A school and a kindergarten do not call their people and their classes the same way. */
export type InThisSchool = (school: string, kindergarten: string) => string;

export type TextsOfALanguage = (say: InThisSchool) => ImportTexts;
