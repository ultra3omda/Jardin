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

const either = eitherIn('es');
const SEXES = { M: 'M', F: 'F' };
const RELATIONS = STUDENT_IMPORT_RELATIONS.es;
const REGIMES = {
  STANDARD: 'Estándar',
  VEGETARIAN: 'Vegetariano',
  HALAL: 'Halal',
  NO_PORK: 'Sin cerdo',
  OTHER: 'Otro',
};
const DIRECTIONS = { MORNING: 'Mañana', EVENING: 'Tarde', BOTH: 'Ida y vuelta' };

const PERSON = {
  firstName: { label: 'Nombre', example: 'Sami' },
  lastName: { label: 'Apellidos', example: 'Ben Ali' },
  email: {
    label: 'Correo electrónico',
    example: 'sami.benali@ejemplo.tn',
    hint: 'Una dirección por persona: sirve para iniciar sesión.',
  },
};
const SCHOOL_YEAR = { label: 'Curso escolar', example: '2026-2027' };

const people = (say: InThisSchool): Pick<ListTexts, 'parents' | 'staff' | 'teachers'> => ({
  parents: { label: 'Familias', columns: PERSON },
  teachers: { label: say('Profesores', 'Educadores'), columns: PERSON },
  staff: { label: 'Personal', columns: PERSON },
});

const lessons = (say: InThisSchool): Pick<ListTexts, 'classes' | 'grade-periods' | 'subjects'> => ({
  classes: {
    label: say('Clases', 'Grupos'),
    columns: {
      name: { label: 'Nombre', example: say('1.º A', 'Mariposas') },
      level: {
        label: say('Nivel', 'Franja de edad'),
        example: say('1.º de Primaria', '4 años'),
        hint: say('1.º de Primaria, 2.º de Primaria…', '3 años, 4 años…'),
      },
      schoolYear: SCHOOL_YEAR,
    },
  },
  subjects: {
    label: 'Asignaturas',
    columns: {
      name: { label: 'Nombre', example: 'Matemáticas' },
      code: { label: 'Código', example: 'MATE' },
      emoji: { label: 'Emoji', example: '📐' },
      coefficient: { label: 'Coeficiente', example: '4', hint: 'De 1 a 10. Vacío: 1.' },
      levels: {
        label: say('Niveles', 'Franjas de edad'),
        example: say('1.º;2.º;3.º', '3 años;4 años'),
        hint: 'Separados por un punto y coma. Vacío: todos.',
      },
    },
  },
  'grade-periods': {
    label: 'Periodos',
    columns: {
      name: { label: 'Nombre', example: 'Trimestre 1' },
      schoolYear: SCHOOL_YEAR,
      startDate: { label: 'Inicio', example: '15/09/2026' },
      endDate: { label: 'Fin', example: '20/12/2026' },
    },
  },
});

const pupils = (say: InThisSchool): ListTexts['students'] => ({
  label: say('Alumnos', 'Niños'),
  columns: pupilColumns('es', {
    firstName: { example: 'Lina' },
    lastName: { example: 'Ben Ali' },
    dateOfBirth: { example: '15/09/2018', hint: 'Día/mes/año' },
    sex: { example: SEXES.F, hint: either(Object.values(SEXES)) },
    classroom: {
      example: say('1.º A', 'Mariposas'),
      hint: say('Nombre de una clase ya creada', 'Nombre de un grupo ya creado'),
    },
    parentEmail: {
      example: 'sami.benali@ejemplo.tn',
      hint: say(
        'El alumno queda vinculado a este familiar en cuanto existe su cuenta.',
        'El niño queda vinculado a este familiar en cuanto existe su cuenta.',
      ),
    },
    relationType: {
      example: RELATIONS.MOTHER,
      hint: either(Object.values(RELATIONS)),
    },
    schoolYear: { example: '', hint: 'Por ejemplo, 2026-2027. Vacío: el curso actual.' },
    nationality: { example: 'TN', hint: 'Código del país en dos letras' },
    city: { example: 'Túnez' },
    country: { example: 'TN', hint: 'Código del país en dos letras' },
    motherTongue: { example: 'ar', hint: 'Código del idioma en dos letras' },
    siblingsCount: { example: '0' },
  }),
});

const dailyLife = (
  say: InThisSchool,
): Pick<ListTexts, 'bus-routes' | 'meal-plans' | 'transport-assignments'> => {
  const pupil = {
    label: say('Alumno', 'Niño'),
    example: 'Lina Ben Ali',
    hint: say(
      'Nombre y después apellidos de un alumno ya inscrito',
      'Nombre y después apellidos de un niño ya inscrito',
    ),
  };
  return {
    'meal-plans': {
      label: 'Comedor (dietas y alergias)',
      columns: {
        student: pupil,
        regime: { label: 'Dieta', example: 'Estándar', hint: either(Object.values(REGIMES)) },
        allergies: {
          label: 'Alergias',
          example: 'Cacahuetes, lactosa',
          hint: 'Vacío: lo que ya está anotado se queda. «ninguna» lo borra.',
        },
        active: {
          label: 'Activo',
          example: 'sí',
          hint: 'sí o no. Vacío: nada cambia (sí para una dieta nueva).',
        },
      },
    },
    'bus-routes': {
      label: 'Líneas de autobús',
      columns: {
        name: { label: 'Nombre', example: 'Línea Norte' },
        departureTime: { label: 'Salida', example: '07:30' },
        returnTime: { label: 'Regreso', example: '16:30' },
        driverName: { label: 'Conductor', example: 'Sr. Gharbi' },
        driverPhone: { label: 'Teléfono', example: '20 123 456' },
        vehiclePlate: { label: 'Matrícula', example: '123 TUN 4567' },
        capacity: { label: 'Capacidad', example: '30', hint: 'Número de plazas' },
      },
    },
    'transport-assignments': {
      label: 'Asignaciones de transporte',
      columns: {
        student: pupil,
        route: {
          label: 'Línea',
          example: 'Línea Norte',
          hint: 'Nombre de una línea de autobús ya creada',
        },
        direction: {
          label: 'Trayecto',
          example: DIRECTIONS.BOTH,
          hint: `${either(Object.values(DIRECTIONS))}. Vacío: ida y vuelta.`,
        },
      },
    },
  };
};

const CELL: CellTexts = {
  toFill: 'por rellenar',
  tooLong: (max) => `${max} caracteres como máximo`,
  unknown: (typed, expected) => `«${typed}» no se reconoce (${expected})`,
  yesOrNo: 'escribe sí o no',
  number: (min, max) => `se espera un número de ${min} a ${max}`,
  notATime: (typed) => `«${typed}» no es una hora (07:30, por ejemplo)`,
  notADay: (typed, year) => `«${typed}» no es una fecha (15/09/${year} o ${year}-09-15)`,
  checkYear: (typed) => `comprueba el año (${typed})`,
  notASchoolYear: (typed) => `«${typed}» no es un curso escolar (2026-2027)`,
  notAnEmail: (typed) => `«${typed}» no es una dirección de correo`,
  twoLetters: (example) => `se espera un código de dos letras, por ejemplo ${example}`,
  tooManyLevels: (max, length) => `${max} como máximo, de ${length} caracteres cada uno`,
  spreadsheetError: (typed) => `«${typed}» es un error de tu hoja de cálculo`,
  endsTooSoon: 'debe ser posterior al inicio',
};

const LINE: LineTexts = {
  shifted: (cells, expected) =>
    `La línea tiene ${cells} columnas en lugar de ${expected}: pon entre comillas el texto que contiene el separador.`,
  repeats: (earlier) => `Ya está en la línea ${earlier}: esta se ignora.`,
  onlyOne: (earlier) => `ya está en la línea ${earlier}. Deja solo una de estas líneas.`,
};

const KNOWN: KnownTexts = {
  otherLevel: (name, level) => `«${name}» ya existe en «${level}». La importación no lo cambia.`,
  otherSettings: (name) => `«${name}» ya existe con otros ajustes. La importación no los cambia.`,
  otherDates: (name) => `«${name}» ya existe con otras fechas. La importación no las cambia.`,
  subjectComesBack: (name) => `«${name}» estaba archivada: vuelve con sus notas.`,
};

const names = (say: InThisSchool): NameTexts => ({
  noPupil: (typed) => `«${typed}» no está inscrito. Escribe el nombre y después los apellidos.`,
  severalPupils: (typed) =>
    `varios ${say('alumnos', 'niños')} se llaman «${typed}». Quita esas líneas e introdúcelas a mano.`,
  noBusLine: (typed) => `«${typed}» no existe. Créala primero.`,
  severalBusLines: (typed) =>
    `varias líneas de autobús se llaman «${typed}». Cámbiales el nombre primero.`,
});

const ALLERGY: AllergyTexts = {
  none: 'ninguna',
  added: (written) => `se añadirá «${written}».`,
  erased: (written) => `se borrará «${written}».`,
  changed: (before, after) => `«${before}» pasa a ser «${after}».`,
  kept: (written, typed) =>
    `«${written}» sigue anotado. Para borrarlo, escribe «ninguna» en lugar de «${typed}».`,
  forgotten: (written) =>
    `la dieta eliminada indicaba «${written}». Escríbelo en el archivo si sigue siendo cierto.`,
};

const pupilRemarks = (say: InThisSchool): PupilTexts => ({
  noClass: (typed, year) => `«${typed}» no existe en el curso ${year}.`,
  parentToCome: `Ninguna cuenta de familiar tiene esta dirección: ${say('el alumno', 'el niño')} quedará vinculado cuando se cree la cuenta.`,
  enrolled: 'Ya inscrito: nada cambia.',
  archived: `${say('Este alumno', 'Este niño')} está en los archivos: restaura su ficha para volver a inscribirlo.`,
  hasLeft: `${say('Este alumno', 'Este niño')} ha dejado el centro: vuelve a inscribirlo desde su ficha.`,
  otherClass: (name) =>
    say(
      `Su clase actual es ${name}: cámbiala desde su ficha.`,
      `Su grupo actual es ${name}: cámbialo desde su ficha.`,
    ),
  withoutClass: say(
    'Sin clase por ahora: elígela desde su ficha.',
    'Sin grupo por ahora: elígelo desde su ficha.',
  ),
  parentNotLinked: `Este familiar no está vinculado ${say('al alumno', 'al niño')}: añádelo desde su ficha.`,
});

const personRemarks = (say: InThisSchool): PersonTexts => ({
  repeated: (email) => `${email} ya está en otra línea.`,
  closed: (email) => `${email} tiene una cuenta cerrada: vuelve a abrirla en lugar de crear otra.`,
  taken: (email) => `${email} ya tiene una cuenta.`,
  takenAs: (email, role) => `${email} ya tiene una cuenta (${role}).`,
  roles: {
    PARENT: 'familiar',
    TEACHER: say('profesor', 'educador'),
    STAFF: 'personal',
    SCHOOL_ADMIN: 'dirección',
  },
});

const tooLarge = ({ megabytes }: { megabytes: number }) =>
  `Este archivo supera los ${megabytes} MB. Reparte sus líneas en varios archivos.`;
const tooManyRows = ({ max }: { max: number }) =>
  `Este archivo tiene más de ${max} líneas: importa ${max} como máximo cada vez.`;

const REFUSAL: RefusalTexts = {
  CSV_TOO_LARGE: tooLarge,
  FILE_TOO_LARGE: tooLarge,
  CSV_TOO_MANY_ROWS: tooManyRows,
  TOO_MANY_ROWS: tooManyRows,
  EMPTY_FILE: () =>
    'Este archivo no tiene ninguna línea que importar debajo de los títulos de las columnas.',
  FILE_REQUIRED: () => 'Elige un archivo para importar.',
  IMPORT_FILE_UNREADABLE: () =>
    'No se puede leer este archivo. Ábrelo en tu hoja de cálculo y guárdalo de nuevo, en Excel (.xlsx) o en CSV.',
  XLSX_PARSE_ERROR: () =>
    'No se puede leer este archivo Excel. Guárdalo de nuevo en formato .xlsx o en CSV y vuelve a intentarlo.',
  IMPORT_FILE_TOO_HEAVY: () =>
    'Este archivo pesa demasiado. Copia solo las líneas que quieres importar en un archivo nuevo y vuelve a intentarlo.',
  IMPORT_CELLS_IN_ERROR: ({ cells, others }) =>
    `Hay celdas con errores en este archivo: ${cells.join(', ')}${others > 0 ? ` y ${others} más` : ''}. Corrígelas o vacíalas y vuelve a intentarlo.`,
  IMPORT_COLUMNS_MISSING: ({ columns }) =>
    `Faltan columnas en la primera línea del archivo: ${columns.join(', ')}.`,
  IMPORT_BUSY: () => 'Se está leyendo otro archivo. Vuelve a intentarlo dentro de un minuto.',
  IMPORT_FAILED: () =>
    'La importación ha fallado y no se ha guardado nada. Comprueba el archivo y vuelve a intentarlo; si el problema continúa, contacta con el soporte.',
  DEMO_SCHOOL_LIMIT: ({ max }) =>
    `El centro de demostración acepta ${max} personas por archivo. Deja solo algunas y vuelve a intentarlo.`,
};

export const es: TextsOfALanguage = (say) => ({
  isRightToLeft: false,
  lists: { ...people(say), ...lessons(say), students: pupils(say), ...dailyLife(say) },
  help: {
    sheet: 'Ayuda',
    column: 'Columna',
    required: 'Obligatoria',
    expected: 'Valores esperados',
    yes: 'Sí',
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
