import { STUDENT_IMPORT_RELATIONS } from '@ecole-saas/shared';

import { eitherIn, pupilColumns } from './compose';
import type {
  AllergyTexts,
  CellTexts,
  InThisSchool,
  KnownTexts,
  LineTexts,
  ListTexts,
  NameTexts,
  PersonTexts,
  PupilTexts,
  RefusalTexts,
  TextsOfALanguage,
} from './import-texts';

const either = eitherIn('en');
const SEXES = { M: 'M', F: 'F' };
const RELATIONS = STUDENT_IMPORT_RELATIONS.en;
const REGIMES = {
  STANDARD: 'Standard',
  VEGETARIAN: 'Vegetarian',
  HALAL: 'Halal',
  NO_PORK: 'No pork',
  OTHER: 'Other',
};
const DIRECTIONS = { MORNING: 'Morning', EVENING: 'Evening', BOTH: 'Both ways' };

const PERSON = {
  firstName: { label: 'First name', example: 'Sami' },
  lastName: { label: 'Last name', example: 'Ben Ali' },
  email: {
    label: 'Email',
    example: 'sami.benali@example.tn',
    hint: 'One address per person: it is used to sign in.',
  },
};
const SCHOOL_YEAR = { label: 'School year', example: '2026-2027' };

const people = (say: InThisSchool): Pick<ListTexts, 'parents' | 'staff' | 'teachers'> => ({
  parents: { label: 'Parents', columns: PERSON },
  teachers: { label: say('Teachers', 'Educators'), columns: PERSON },
  staff: { label: 'Staff', columns: PERSON },
});

const lessons = (say: InThisSchool): Pick<ListTexts, 'classes' | 'grade-periods' | 'subjects'> => ({
  classes: {
    label: say('Classes', 'Groups'),
    columns: {
      name: { label: 'Name', example: say('Year 1 A', 'Butterflies') },
      level: {
        label: say('Level', 'Age group'),
        example: say('Year 1', '4 years'),
        hint: say('Year 1, Year 2…', '3 years, 4 years…'),
      },
      schoolYear: SCHOOL_YEAR,
    },
  },
  subjects: {
    label: 'Subjects',
    columns: {
      name: { label: 'Name', example: 'Maths' },
      code: { label: 'Code', example: 'MATH' },
      emoji: { label: 'Emoji', example: '📐' },
      coefficient: { label: 'Coefficient', example: '4', hint: 'From 1 to 10. Empty: 1.' },
      levels: {
        label: say('Levels', 'Age groups'),
        example: say('Year 1;Year 2', '3 years;4 years'),
        hint: 'Separated by a semicolon. Empty: all of them.',
      },
    },
  },
  'grade-periods': {
    label: 'Terms',
    columns: {
      name: { label: 'Name', example: 'Term 1' },
      schoolYear: SCHOOL_YEAR,
      startDate: { label: 'Start', example: '15/09/2026' },
      endDate: { label: 'End', example: '20/12/2026' },
    },
  },
});

const pupils = (say: InThisSchool): ListTexts['students'] => ({
  label: say('Students', 'Children'),
  columns: pupilColumns('en', {
    firstName: { example: 'Lina' },
    lastName: { example: 'Ben Ali' },
    dateOfBirth: { example: '15/09/2018', hint: 'Day/month/year' },
    sex: { example: SEXES.F, hint: either(Object.values(SEXES)) },
    classroom: {
      example: say('Year 1 A', 'Butterflies'),
      hint: say('Name of a class that already exists', 'Name of a group that already exists'),
    },
    parentEmail: {
      example: 'sami.benali@example.tn',
      hint: say(
        'The student is linked to this parent as soon as their account exists.',
        'The child is linked to this parent as soon as their account exists.',
      ),
    },
    relationType: {
      example: RELATIONS.MOTHER,
      hint: either(Object.values(RELATIONS)),
    },
    schoolYear: { example: '', hint: '2026-2027 for example. Empty: the current year.' },
    nationality: { example: 'TN', hint: 'Two-letter country code' },
    city: { example: 'Tunis' },
    country: { example: 'TN', hint: 'Two-letter country code' },
    motherTongue: { example: 'ar', hint: 'Two-letter language code' },
    siblingsCount: { example: '0' },
  }),
});

const dailyLife = (
  say: InThisSchool,
): Pick<ListTexts, 'bus-routes' | 'meal-plans' | 'transport-assignments'> => {
  const pupil = {
    label: say('Student', 'Child'),
    example: 'Lina Ben Ali',
    hint: say(
      'First name, then last name, of a student already enrolled',
      'First name, then last name, of a child already enrolled',
    ),
  };
  return {
    'meal-plans': {
      label: 'Canteen (diets and allergies)',
      columns: {
        student: pupil,
        regime: { label: 'Diet', example: 'Standard', hint: either(Object.values(REGIMES)) },
        allergies: {
          label: 'Allergies',
          example: 'Peanuts, lactose',
          hint: 'Empty: what is already written stays. “none” erases it.',
        },
        active: {
          label: 'Active',
          example: 'yes',
          hint: 'yes or no. Empty: nothing changes (yes for a new diet).',
        },
      },
    },
    'bus-routes': {
      label: 'Bus lines',
      columns: {
        name: { label: 'Name', example: 'North line' },
        departureTime: { label: 'Departure', example: '07:30' },
        returnTime: { label: 'Return', example: '16:30' },
        driverName: { label: 'Driver', example: 'Mr Gharbi' },
        driverPhone: { label: 'Phone', example: '20 123 456' },
        vehiclePlate: { label: 'Number plate', example: '123 TUN 4567' },
        capacity: { label: 'Capacity', example: '30', hint: 'Number of seats' },
      },
    },
    'transport-assignments': {
      label: 'Transport assignments',
      columns: {
        student: pupil,
        route: {
          label: 'Line',
          example: 'North line',
          hint: 'Name of a bus line that already exists',
        },
        direction: {
          label: 'Journey',
          example: DIRECTIONS.BOTH,
          hint: `${either(Object.values(DIRECTIONS))}. Empty: both ways.`,
        },
      },
    },
  };
};

const CELL: CellTexts = {
  toFill: 'to be filled in',
  tooLong: (max) => `${max} characters at most`,
  unknown: (typed, expected) => `“${typed}” is not recognised (${expected})`,
  yesOrNo: 'write yes or no',
  number: (min, max) => `a number from ${min} to ${max} is expected`,
  notATime: (typed) => `“${typed}” is not a time (07:30 for example)`,
  notADay: (typed, year) => `“${typed}” is not a date (15/09/${year} or ${year}-09-15)`,
  checkYear: (typed) => `check the year (${typed})`,
  notASchoolYear: (typed) => `“${typed}” is not a school year (2026-2027)`,
  notAnEmail: (typed) => `“${typed}” is not an email address`,
  twoLetters: (example) => `a two-letter code is expected, ${example} for example`,
  tooManyLevels: (max, length) => `${max} at most, of ${length} characters each`,
  spreadsheetError: (typed) => `“${typed}” is an error of your spreadsheet`,
  endsTooSoon: 'must come after the start',
};

const LINE: LineTexts = {
  shifted: (cells, expected) =>
    `The line has ${cells} columns instead of ${expected}: put the text that holds the separator in quotation marks.`,
  repeats: (earlier) => `Already on line ${earlier}: this one is ignored.`,
  onlyOne: (earlier) => `already on line ${earlier}. Keep only one of these lines.`,
};

const KNOWN: KnownTexts = {
  otherLevel: (name, level) =>
    `“${name}” already exists in “${level}”. The import does not change it.`,
  otherSettings: (name) =>
    `“${name}” already exists with other settings. The import does not change them.`,
  otherDates: (name) =>
    `“${name}” already exists with other dates. The import does not change them.`,
  subjectComesBack: (name) => `“${name}” was archived: it comes back, with its marks.`,
};

const names = (say: InThisSchool): NameTexts => ({
  noPupil: (typed) => `“${typed}” is not enrolled. Write the first name, then the last name.`,
  severalPupils: (typed) =>
    `several ${say('students', 'children')} are called “${typed}”. Remove these lines and enter them by hand.`,
  noBusLine: (typed) => `“${typed}” does not exist. Create it first.`,
  severalBusLines: (typed) => `several bus lines are called “${typed}”. Rename them first.`,
});

const ALLERGY: AllergyTexts = {
  none: 'none',
  added: (written) => `“${written}” will be added.`,
  erased: (written) => `“${written}” will be erased.`,
  changed: (before, after) => `“${before}” becomes “${after}”.`,
  kept: (written, typed) =>
    `“${written}” stays written. To erase it, write “none” instead of “${typed}”.`,
  forgotten: (written) =>
    `the deleted diet mentioned “${written}”. Write it in the file if it is still true.`,
};

const pupilRemarks = (say: InThisSchool): PupilTexts => ({
  noClass: (typed, year) => `“${typed}” does not exist for the year ${year}.`,
  parentToCome: `No parent account has this address: ${say('the student', 'the child')} will be linked to it once the account is created.`,
  enrolled: 'Already enrolled: nothing changes.',
  archived: `${say('This student', 'This child')} is in the archives: restore their record to enrol them again.`,
  hasLeft: say(
    'This student has left the school: enrol them again from their record.',
    'This child has left the school: enrol them again from their record.',
  ),
  otherClass: (name) =>
    `Their current ${say('class', 'group')} is ${name}: change it from their record.`,
  withoutClass: `No ${say('class', 'group')} for now: choose one from their record.`,
  parentNotLinked: `This parent is not linked to ${say('the student', 'the child')}: add them from the record.`,
});

const personRemarks = (say: InThisSchool): PersonTexts => ({
  repeated: (email) => `${email} is already on another line.`,
  closed: (email) => `${email} has a closed account: reopen it instead of creating another one.`,
  taken: (email) => `${email} already has an account.`,
  takenAs: (email, role) => `${email} already has an account (${role}).`,
  roles: {
    PARENT: 'parent',
    TEACHER: say('teacher', 'educator'),
    STAFF: 'staff',
    SCHOOL_ADMIN: 'school management',
  },
});

const tooLarge = ({ megabytes }: { megabytes: number }) =>
  `This file is over ${megabytes} MB. Split its lines into several files.`;
const tooManyRows = ({ max }: { max: number }) =>
  `This file has more than ${max} lines: import ${max} at most at a time.`;

const REFUSAL: RefusalTexts = {
  CSV_TOO_LARGE: tooLarge,
  FILE_TOO_LARGE: tooLarge,
  CSV_TOO_MANY_ROWS: tooManyRows,
  TOO_MANY_ROWS: tooManyRows,
  EMPTY_FILE: () => 'This file has no line to import below the column titles.',
  FILE_REQUIRED: () => 'Choose a file to import.',
  IMPORT_FILE_UNREADABLE: () =>
    'This file cannot be read. Open it in your spreadsheet and save it again, as Excel (.xlsx) or CSV.',
  XLSX_PARSE_ERROR: () =>
    'This Excel file cannot be read. Save it again as .xlsx or CSV, then try again.',
  IMPORT_FILE_TOO_HEAVY: () =>
    'This file is too heavy. Copy only the lines to import into a new file, then try again.',
  IMPORT_CELLS_IN_ERROR: ({ cells, others }) =>
    `Some cells of this file are in error: ${cells.join(', ')}${others > 0 ? ` and ${others} more` : ''}. Correct or empty them, then try again.`,
  IMPORT_COLUMNS_MISSING: ({ columns }) =>
    `Columns missing from the first line of the file: ${columns.join(', ')}.`,
  IMPORT_BUSY: () => 'Another file is being read. Try again in a minute.',
  IMPORT_FAILED: () =>
    'The import failed and nothing was saved. Check the file and try again; if the problem remains, contact support.',
  DEMO_SCHOOL_LIMIT: ({ max }) =>
    `The demonstration school accepts ${max} people per file. Keep a few of them, then try again.`,
};

export const en: TextsOfALanguage = (say) => ({
  isRightToLeft: false,
  lists: { ...people(say), ...lessons(say), students: pupils(say), ...dailyLife(say) },
  help: {
    sheet: 'Help',
    column: 'Column',
    required: 'Required',
    expected: 'Expected values',
    yes: 'Yes',
    no: 'No',
  },
  words: { sexes: SEXES, relations: RELATIONS, regimes: REGIMES, directions: DIRECTIONS },
  either,
  titled: (title, remark) => `${title}: ${remark}`,
  separator: '; ',
  cell: CELL,
  line: LINE,
  known: KNOWN,
  name: names(say),
  allergy: ALLERGY,
  pupil: pupilRemarks(say),
  person: personRemarks(say),
  refusal: REFUSAL,
});
