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

const either = eitherIn('fr');
const SEXES = { M: 'M', F: 'F' };
const RELATIONS = STUDENT_IMPORT_RELATIONS.fr;
const REGIMES = {
  STANDARD: 'Standard',
  VEGETARIAN: 'Végétarien',
  HALAL: 'Halal',
  NO_PORK: 'Sans porc',
  OTHER: 'Autre',
};
const DIRECTIONS = { MORNING: 'Matin', EVENING: 'Soir', BOTH: 'Aller-retour' };

const PERSON = {
  firstName: { label: 'Prénom', example: 'Sami' },
  lastName: { label: 'Nom', example: 'Ben Ali' },
  email: {
    label: 'E-mail',
    example: 'sami.benali@exemple.tn',
    hint: 'Une adresse par personne : elle sert à se connecter.',
  },
};
const SCHOOL_YEAR = { label: 'Année scolaire', example: '2026-2027' };

const people = (say: InThisSchool): Pick<ListTexts, 'parents' | 'staff' | 'teachers'> => ({
  parents: { label: 'Parents', columns: PERSON },
  teachers: { label: say('Enseignants', 'Animateurs'), columns: PERSON },
  staff: { label: 'Personnel', columns: PERSON },
});

const lessons = (say: InThisSchool): Pick<ListTexts, 'classes' | 'grade-periods' | 'subjects'> => ({
  classes: {
    label: say('Classes', 'Groupes'),
    columns: {
      name: { label: 'Nom', example: say('CP-A', 'Papillons') },
      level: {
        label: say('Niveau', "Tranche d'âge"),
        example: say('CP', '4 ans'),
        hint: say('CP, CE1, 6e…', '3 ans, 4 ans…'),
      },
      schoolYear: SCHOOL_YEAR,
    },
  },
  subjects: {
    label: 'Matières',
    columns: {
      name: { label: 'Nom', example: 'Mathématiques' },
      code: { label: 'Code', example: 'MATH' },
      emoji: { label: 'Emoji', example: '📐' },
      coefficient: { label: 'Coefficient', example: '4', hint: 'De 1 à 10. Vide : 1.' },
      levels: {
        label: say('Niveaux', "Tranches d'âge"),
        example: say('CP;CE1;CE2', '3 ans;4 ans'),
        hint: 'Séparés par un point-virgule. Vide : tous.',
      },
    },
  },
  'grade-periods': {
    label: 'Périodes',
    columns: {
      name: { label: 'Nom', example: 'Trimestre 1' },
      schoolYear: SCHOOL_YEAR,
      startDate: { label: 'Début', example: '15/09/2026' },
      endDate: { label: 'Fin', example: '20/12/2026' },
    },
  },
});

const pupils = (say: InThisSchool): ListTexts['students'] => ({
  label: say('Élèves', 'Enfants'),
  columns: pupilColumns('fr', {
    firstName: { example: 'Lina' },
    lastName: { example: 'Ben Ali' },
    dateOfBirth: { example: '15/09/2018', hint: 'Jour/mois/année' },
    sex: { example: SEXES.F, hint: either(Object.values(SEXES)) },
    classroom: {
      example: say('CP-A', 'Papillons'),
      hint: say("Nom d'une classe déjà créée", "Nom d'un groupe déjà créé"),
    },
    parentEmail: {
      example: 'sami.benali@exemple.tn',
      hint: say(
        "L'élève est rattaché à ce parent dès que son compte existe.",
        "L'enfant est rattaché à ce parent dès que son compte existe.",
      ),
    },
    relationType: {
      example: RELATIONS.MOTHER,
      hint: either(Object.values(RELATIONS)),
    },
    schoolYear: { example: '', hint: "2026-2027 par exemple. Vide : l'année en cours." },
    nationality: { example: 'TN', hint: 'Code du pays en deux lettres' },
    city: { example: 'Tunis' },
    country: { example: 'TN', hint: 'Code du pays en deux lettres' },
    motherTongue: { example: 'ar', hint: 'Code de la langue en deux lettres' },
    siblingsCount: { example: '0' },
  }),
});

const dailyLife = (
  say: InThisSchool,
): Pick<ListTexts, 'bus-routes' | 'meal-plans' | 'transport-assignments'> => {
  const pupil = {
    label: say('Élève', 'Enfant'),
    example: 'Lina Ben Ali',
    hint: say(
      "Prénom puis nom d'un élève déjà inscrit",
      "Prénom puis nom d'un enfant déjà inscrit",
    ),
  };
  return {
    'meal-plans': {
      label: 'Cantine (régimes et allergies)',
      columns: {
        student: pupil,
        regime: { label: 'Régime', example: 'Standard', hint: either(Object.values(REGIMES)) },
        allergies: {
          label: 'Allergies',
          example: 'Arachides, lactose',
          hint: "Vide : ce qui est déjà noté reste. « aucune » l'efface.",
        },
        active: {
          label: 'Actif',
          example: 'oui',
          hint: 'oui ou non. Vide : rien ne change (oui pour un nouveau régime).',
        },
      },
    },
    'bus-routes': {
      label: 'Lignes de bus',
      columns: {
        name: { label: 'Nom', example: 'Ligne Nord' },
        departureTime: { label: 'Départ', example: '07:30' },
        returnTime: { label: 'Retour', example: '16:30' },
        driverName: { label: 'Chauffeur', example: 'M. Gharbi' },
        driverPhone: { label: 'Téléphone', example: '20 123 456' },
        vehiclePlate: { label: 'Immatriculation', example: '123 TUN 4567' },
        capacity: { label: 'Capacité', example: '30', hint: 'Nombre de places' },
      },
    },
    'transport-assignments': {
      label: 'Affectations transport',
      columns: {
        student: pupil,
        route: {
          label: 'Ligne',
          example: 'Ligne Nord',
          hint: "Nom d'une ligne de bus déjà créée",
        },
        direction: {
          label: 'Trajet',
          example: DIRECTIONS.BOTH,
          hint: `${either(Object.values(DIRECTIONS))}. Vide : aller-retour.`,
        },
      },
    },
  };
};

const CELL: CellTexts = {
  toFill: 'à remplir',
  tooLong: (max) => `${max} caractères au plus`,
  unknown: (typed, expected) => `« ${typed} » n'est pas reconnu (${expected})`,
  yesOrNo: 'écrivez oui ou non',
  number: (min, max) => `un nombre de ${min} à ${max} est attendu`,
  notATime: (typed) => `« ${typed} » n'est pas une heure (07:30 par exemple)`,
  notADay: (typed, year) => `« ${typed} » n'est pas une date (15/09/${year} ou ${year}-09-15)`,
  checkYear: (typed) => `vérifiez l'année (${typed})`,
  notASchoolYear: (typed) => `« ${typed} » n'est pas une année scolaire (2026-2027)`,
  notAnEmail: (typed) => `« ${typed} » n'est pas une adresse e-mail`,
  twoLetters: (example) => `un code de deux lettres est attendu, ${example} par exemple`,
  tooManyLevels: (max, length) => `${max} au plus, de ${length} caractères chacun`,
  spreadsheetError: (typed) => `« ${typed} » est une erreur de votre tableur`,
  endsTooSoon: 'doit venir après le début',
};

const LINE: LineTexts = {
  shifted: (cells, expected) =>
    `La ligne a ${cells} colonnes au lieu de ${expected} : mettez entre guillemets le texte qui contient le séparateur.`,
  repeats: (earlier) => `Déjà à la ligne ${earlier} : celle-ci est ignorée.`,
  onlyOne: (earlier) => `déjà à la ligne ${earlier}. Gardez une seule de ces lignes.`,
};

const KNOWN: KnownTexts = {
  otherLevel: (name, level) =>
    `« ${name} » existe déjà en « ${level} ». L'import ne le change pas.`,
  otherSettings: (name) =>
    `« ${name} » existe déjà avec d'autres réglages. L'import ne les change pas.`,
  otherDates: (name) => `« ${name} » existe déjà avec d'autres dates. L'import ne les change pas.`,
  subjectComesBack: (name) => `« ${name} » était archivée : elle revient, avec ses notes.`,
};

const names = (say: InThisSchool): NameTexts => ({
  noPupil: (typed) => `« ${typed} » n'est pas inscrit. Écrivez le prénom, puis le nom.`,
  severalPupils: (typed) =>
    `plusieurs ${say('élèves', 'enfants')} s'appellent « ${typed} ». Retirez ces lignes et saisissez-les à la main.`,
  noBusLine: (typed) => `« ${typed} » n'existe pas. Créez-la d'abord.`,
  severalBusLines: (typed) =>
    `plusieurs lignes de bus s'appellent « ${typed} ». Renommez-les d'abord.`,
});

const ALLERGY: AllergyTexts = {
  none: 'aucune',
  added: (written) => `« ${written} » sera ajouté.`,
  erased: (written) => `« ${written} » sera effacé.`,
  changed: (before, after) => `« ${before} » devient « ${after} ».`,
  kept: (written, typed) =>
    `« ${written} » reste noté. Pour l'effacer, écrivez « aucune » au lieu de « ${typed} ».`,
  forgotten: (written) =>
    `le régime supprimé notait « ${written} ». Écrivez-le dans le fichier si c'est encore vrai.`,
};

const pupilRemarks = (say: InThisSchool): PupilTexts => ({
  noClass: (typed, year) => `« ${typed} » n'existe pas pour l'année ${year}.`,
  parentToCome: `Aucun compte parent n'a cette adresse : ${say("l'élève", "l'enfant")} lui sera rattaché quand le compte sera créé.`,
  enrolled: 'Déjà inscrit : rien ne change.',
  archived: say(
    'Cet élève est dans les archives : restaurez sa fiche pour le réinscrire.',
    'Cet enfant est dans les archives : restaurez sa fiche pour le réinscrire.',
  ),
  hasLeft: say(
    "Cet élève a quitté l'école : réinscrivez-le depuis sa fiche.",
    "Cet enfant a quitté l'établissement : réinscrivez-le depuis sa fiche.",
  ),
  otherClass: (name) =>
    say(
      `Sa classe actuelle est ${name} : changez-la depuis sa fiche.`,
      `Son groupe actuel est ${name} : changez-le depuis sa fiche.`,
    ),
  withoutClass: say(
    'Sans classe pour le moment : choisissez-la depuis sa fiche.',
    'Sans groupe pour le moment : choisissez-le depuis sa fiche.',
  ),
  parentNotLinked: `Ce parent n'est pas rattaché à ${say("l'élève", "l'enfant")} : ajoutez-le depuis sa fiche.`,
});

const personRemarks = (say: InThisSchool): PersonTexts => ({
  repeated: (email) => `${email} est déjà sur une autre ligne.`,
  closed: (email) => `${email} a un compte fermé : rouvrez-le au lieu d'en créer un autre.`,
  taken: (email) => `${email} a déjà un compte.`,
  takenAs: (email, role) => `${email} a déjà un compte (${role}).`,
  roles: {
    PARENT: 'parent',
    TEACHER: say('enseignant', 'animateur'),
    STAFF: 'personnel',
    SCHOOL_ADMIN: 'direction',
  },
});

const tooLarge = ({ megabytes }: { megabytes: number }) =>
  `Ce fichier dépasse ${megabytes} Mo. Répartissez ses lignes dans plusieurs fichiers.`;
const tooManyRows = ({ max }: { max: number }) =>
  `Ce fichier a plus de ${max} lignes : importez-en ${max} au plus à la fois.`;

const REFUSAL: RefusalTexts = {
  CSV_TOO_LARGE: tooLarge,
  FILE_TOO_LARGE: tooLarge,
  CSV_TOO_MANY_ROWS: tooManyRows,
  TOO_MANY_ROWS: tooManyRows,
  EMPTY_FILE: () => 'Ce fichier ne contient aucune ligne à importer sous les titres de colonnes.',
  FILE_REQUIRED: () => 'Choisissez un fichier à importer.',
  IMPORT_FILE_UNREADABLE: () =>
    'Ce fichier est illisible. Ouvrez-le dans votre tableur et enregistrez-le de nouveau, en Excel (.xlsx) ou en CSV.',
  XLSX_PARSE_ERROR: () =>
    'Ce fichier Excel est illisible. Enregistrez-le de nouveau au format .xlsx ou en CSV, puis réessayez.',
  IMPORT_FILE_TOO_HEAVY: () =>
    'Ce fichier est trop lourd. Copiez seulement les lignes à importer dans un nouveau fichier, puis réessayez.',
  IMPORT_CELLS_IN_ERROR: ({ cells, others }) =>
    `Des cellules de ce fichier sont en erreur : ${cells.join(', ')}${others > 0 ? ` et ${others} de plus` : ''}. Corrigez-les ou videz-les, puis réessayez.`,
  IMPORT_COLUMNS_MISSING: ({ columns }) =>
    `Colonnes introuvables dans la première ligne du fichier : ${columns.join(', ')}.`,
  IMPORT_BUSY: () => 'Un autre fichier est en cours de lecture. Réessayez dans une minute.',
  IMPORT_FAILED: () =>
    "L'import a échoué et rien n'a été enregistré. Vérifiez le fichier et réessayez ; si le problème persiste, contactez le support.",
  DEMO_SCHOOL_LIMIT: ({ max }) =>
    `L'école de démonstration accepte ${max} personnes par fichier. Gardez-en quelques-unes, puis réessayez.`,
};

export const fr: TextsOfALanguage = (say) => ({
  isRightToLeft: false,
  lists: { ...people(say), ...lessons(say), students: pupils(say), ...dailyLife(say) },
  help: {
    sheet: 'Aide',
    column: 'Colonne',
    required: 'Obligatoire',
    expected: 'Valeurs attendues',
    yes: 'Oui',
    no: 'Non',
  },
  words: { sexes: SEXES, relations: RELATIONS, regimes: REGIMES, directions: DIRECTIONS },
  either,
  titled: (title, remark) => `${title} : ${remark}`,
  separator: ' ; ',
  cell: CELL,
  line: LINE,
  known: KNOWN,
  name: names(say),
  allergy: ALLERGY,
  pupil: pupilRemarks(say),
  person: personRemarks(say),
  refusal: REFUSAL,
});
