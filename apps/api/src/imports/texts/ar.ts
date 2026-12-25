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

const either = eitherIn('ar');
const SEXES = { M: 'ذكر', F: 'أنثى' };
const RELATIONS = STUDENT_IMPORT_RELATIONS.ar;
const REGIMES = {
  STANDARD: 'عادي',
  VEGETARIAN: 'نباتي',
  HALAL: 'حلال',
  NO_PORK: 'دون لحم خنزير',
  OTHER: 'نظام آخر',
};
const DIRECTIONS = { MORNING: 'الصباح', EVENING: 'المساء', BOTH: 'ذهاب وإياب' };

const PERSON = {
  firstName: { label: 'الاسم', example: 'سامي' },
  lastName: { label: 'اللقب', example: 'بن علي' },
  email: {
    label: 'البريد الإلكتروني',
    example: 'sami.benali@exemple.tn',
    hint: 'عنوان لكل شخص: يُستعمل لتسجيل الدخول.',
  },
};
const SCHOOL_YEAR = { label: 'السنة الدراسية', example: '2026-2027' };
/**
 * Among Arabic letters, `2026-2027` would be read `2027-2026`: this mark holds it as it is typed.
 * Every spreadsheet knows it, which is not sure of the isolates that the screens use.
 */
const AS_TYPED = '\u200e';

const people = (say: InThisSchool): Pick<ListTexts, 'parents' | 'staff' | 'teachers'> => ({
  parents: { label: 'الأولياء', columns: PERSON },
  teachers: { label: say('المعلّمون', 'المنشّطون'), columns: PERSON },
  staff: { label: 'الموظّفون', columns: PERSON },
});

const lessons = (say: InThisSchool): Pick<ListTexts, 'classes' | 'grade-periods' | 'subjects'> => ({
  classes: {
    label: say('الأقسام', 'المجموعات'),
    columns: {
      name: { label: 'الاسم', example: say('الأولى أ', 'الفراشات') },
      level: {
        label: say('المستوى', 'الفئة العمرية'),
        example: say('السنة الأولى', '4 سنوات'),
        hint: say('السنة الأولى، السنة الثانية…', '3 سنوات، 4 سنوات…'),
      },
      schoolYear: SCHOOL_YEAR,
    },
  },
  subjects: {
    label: 'المواد',
    columns: {
      name: { label: 'الاسم', example: 'الرياضيات' },
      code: { label: 'الرمز', example: 'رياض' },
      emoji: { label: 'رمز تعبيري', example: '📐' },
      coefficient: { label: 'الضارب', example: '4', hint: 'من 1 إلى 10. فارغ: 1.' },
      levels: {
        label: say('المستويات', 'الفئات العمرية'),
        example: say('الأولى؛الثانية؛الثالثة', '3 سنوات؛4 سنوات'),
        hint: 'تفصل بينها فاصلة منقوطة. فارغ: كلها.',
      },
    },
  },
  'grade-periods': {
    label: 'الفترات',
    columns: {
      name: { label: 'الاسم', example: 'الثلاثي الأول' },
      schoolYear: SCHOOL_YEAR,
      startDate: { label: 'البداية', example: '15/09/2026' },
      endDate: { label: 'النهاية', example: '20/12/2026' },
    },
  },
});

const pupils = (say: InThisSchool): ListTexts['students'] => ({
  label: say('التلاميذ', 'الأطفال'),
  columns: pupilColumns('ar', {
    firstName: { example: 'لينا' },
    lastName: { example: 'بن علي' },
    dateOfBirth: { example: '15/09/2018', hint: 'اليوم/الشهر/السنة' },
    sex: { example: SEXES.F, hint: either(Object.values(SEXES)) },
    classroom: {
      example: say('الأولى أ', 'الفراشات'),
      hint: say('اسم قسم موجود من قبل', 'اسم مجموعة موجودة من قبل'),
    },
    parentEmail: {
      example: 'sami.benali@exemple.tn',
      hint: say(
        'يُربط التلميذ بهذا الوليّ عند إنشاء حسابه.',
        'يُربط الطفل بهذا الوليّ عند إنشاء حسابه.',
      ),
    },
    relationType: {
      example: RELATIONS.MOTHER,
      hint: either(Object.values(RELATIONS)),
    },
    schoolYear: { example: '', hint: `مثلًا ${AS_TYPED}2026-2027. فارغ: السنة الحالية.` },
    nationality: { example: 'TN', hint: 'رمز البلد من حرفين' },
    city: { example: 'تونس' },
    country: { example: 'TN', hint: 'رمز البلد من حرفين' },
    motherTongue: { example: 'ar', hint: 'رمز اللغة من حرفين' },
    siblingsCount: { example: '0' },
  }),
});

const dailyLife = (
  say: InThisSchool,
): Pick<ListTexts, 'bus-routes' | 'meal-plans' | 'transport-assignments'> => {
  const pupil = {
    label: say('التلميذ', 'الطفل'),
    example: 'لينا بن علي',
    hint: say('اسم تلميذ مسجَّل ثم لقبه', 'اسم طفل مسجَّل ثم لقبه'),
  };
  return {
    'meal-plans': {
      label: 'المطعم (الأنظمة والحساسية)',
      columns: {
        student: pupil,
        regime: {
          label: 'النظام الغذائي',
          example: REGIMES.STANDARD,
          hint: either(Object.values(REGIMES)),
        },
        allergies: {
          label: 'الحساسية',
          example: 'الفول السوداني، اللاكتوز',
          hint: 'فارغ: يبقى ما هو مدوَّن. «لا شيء» يحذفه.',
        },
        active: {
          label: 'نشط',
          example: 'نعم',
          hint: 'نعم أو لا. فارغ: لا يتغيّر شيء (نعم لنظام جديد).',
        },
      },
    },
    'bus-routes': {
      label: 'خطوط الحافلات',
      columns: {
        name: { label: 'الاسم', example: 'الخط الشمالي' },
        departureTime: { label: 'الانطلاق', example: '07:30' },
        returnTime: { label: 'العودة', example: '16:30' },
        driverName: { label: 'السائق', example: 'السيد الغربي' },
        driverPhone: { label: 'الهاتف', example: '20 123 456' },
        vehiclePlate: { label: 'رقم اللوحة', example: '123 تونس 4567' },
        capacity: { label: 'السعة', example: '30', hint: 'عدد المقاعد' },
      },
    },
    'transport-assignments': {
      label: 'تعيينات النقل',
      columns: {
        student: pupil,
        route: { label: 'الخط', example: 'الخط الشمالي', hint: 'اسم خط حافلة موجود من قبل' },
        direction: {
          label: 'الرحلة',
          example: DIRECTIONS.BOTH,
          hint: `${either(Object.values(DIRECTIONS))}. فارغ: ذهاب وإياب.`,
        },
      },
    },
  };
};

const CELL: CellTexts = {
  toFill: 'خانة يجب ملؤها',
  tooLong: (max) => `عدد الأحرف ${max} على الأكثر`,
  unknown: (typed, expected) => `«${typed}» غير معروف (${expected})`,
  yesOrNo: 'اكتب نعم أو لا',
  number: (min, max) => `اكتب عددًا من ${min} إلى ${max}`,
  notATime: (typed) => `«${typed}» ليس وقتًا (مثلًا 07:30)`,
  notADay: (typed, year) => `«${typed}» ليس تاريخًا (15/09/${year} أو ${AS_TYPED}${year}-09-15)`,
  checkYear: (typed) => `تحقّق من السنة (${typed})`,
  notASchoolYear: (typed) => `«${typed}» ليست سنة دراسية (${AS_TYPED}2026-2027)`,
  notAnEmail: (typed) => `«${typed}» ليس عنوان بريد إلكتروني`,
  twoLetters: (example) => `اكتب رمزًا من حرفين، مثل ${example}`,
  tooManyLevels: (max, length) => `${max} على الأكثر، ولا يتجاوز كل منها ${length} حرفًا`,
  spreadsheetError: (typed) => `«${typed}» خطأ في برنامج الجداول`,
  endsTooSoon: 'يجب أن تكون بعد البداية',
};

const LINE: LineTexts = {
  shifted: (cells, expected) =>
    `عدد أعمدة هذا السطر ${cells} بدل ${expected}: ضع النص الذي يحتوي على الفاصل بين علامتي تنصيص.`,
  repeats: (earlier) => `مذكور من قبل في السطر ${earlier}: لن يُقرأ هذا السطر.`,
  onlyOne: (earlier) => `مذكور من قبل في السطر ${earlier}. أبقِ سطرًا واحدًا منهما.`,
};

const KNOWN: KnownTexts = {
  otherLevel: (name, level) => `«${name}» موجود من قبل في «${level}». لا يغيّر الاستيراد ذلك.`,
  otherSettings: (name) => `«${name}» موجود من قبل بإعدادات أخرى. لا يغيّرها الاستيراد.`,
  otherDates: (name) => `«${name}» موجود من قبل بتواريخ أخرى. لا يغيّرها الاستيراد.`,
  subjectComesBack: (name) => `كانت «${name}» مؤرشفة: ستعود مع أعدادها.`,
};

const names = (say: InThisSchool): NameTexts => ({
  noPupil: (typed) => `«${typed}» غير مسجَّل. اكتب الاسم ثم اللقب.`,
  severalPupils: (typed) =>
    `عدّة ${say('تلاميذ', 'أطفال')} يحملون الاسم «${typed}». احذف هذه الأسطر وأدخلها يدويًا.`,
  noBusLine: (typed) => `«${typed}» غير موجود. أنشئ هذا الخط أولًا.`,
  severalBusLines: (typed) => `عدّة خطوط تحمل الاسم «${typed}». غيّر أسماءها أولًا.`,
});

const ALLERGY: AllergyTexts = {
  none: 'لا شيء',
  added: (written) => `سيُضاف «${written}».`,
  erased: (written) => `سيُحذف «${written}».`,
  changed: (before, after) => `سيتغيّر «${before}» إلى «${after}».`,
  kept: (written, typed) => `سيبقى «${written}» مدوَّنًا. لحذفه، اكتب «لا شيء» بدل «${typed}».`,
  forgotten: (written) =>
    `كان النظام الغذائي المحذوف يذكر «${written}». اكتبه في الملف إن كان لا يزال صحيحًا.`,
};

const pupilRemarks = (say: InThisSchool): PupilTexts => ({
  noClass: (typed, year) =>
    say(`«${typed}» غير موجود في سنة ${year}.`, `«${typed}» غير موجودة في سنة ${year}.`),
  parentToCome: `لا يوجد حساب وليّ بهذا العنوان: سيُربط به ${say('التلميذ', 'الطفل')} عند إنشاء الحساب.`,
  enrolled: 'مسجَّل من قبل: لن يتغيّر شيء.',
  archived: say(
    'هذا التلميذ في الأرشيف: استرجع ملفه لإعادة تسجيله.',
    'هذا الطفل في الأرشيف: استرجع ملفه لإعادة تسجيله.',
  ),
  hasLeft: say(
    'غادر هذا التلميذ المدرسة: أعد تسجيله من ملفه.',
    'غادر هذا الطفل المؤسسة: أعد تسجيله من ملفه.',
  ),
  otherClass: (name) =>
    say(`قسمه الحالي ${name}: غيّره من ملفه.`, `مجموعته الحالية ${name}: غيّرها من ملفه.`),
  withoutClass: say(
    'بلا قسم حاليًا: اختر قسمه من ملفه.',
    'بلا مجموعة حاليًا: اختر مجموعته من ملفه.',
  ),
  parentNotLinked: `هذا الوليّ غير مرتبط ${say('بالتلميذ', 'بالطفل')}: أضفه من ملفه.`,
});

const personRemarks = (say: InThisSchool): PersonTexts => ({
  repeated: (email) => `${email} مذكور من قبل في سطر آخر.`,
  closed: (email) => `${email} له حساب مغلق: أعد فتحه بدل إنشاء حساب آخر.`,
  taken: (email) => `${email} له حساب من قبل.`,
  takenAs: (email, role) => `${email} له حساب من قبل (${role}).`,
  roles: {
    PARENT: 'وليّ',
    TEACHER: say('معلّم', 'منشّط'),
    STAFF: 'موظّف',
    SCHOOL_ADMIN: 'الإدارة',
  },
});

const tooLarge = ({ megabytes }: { megabytes: number }) =>
  `يتجاوز هذا الملف ${megabytes} ميغابايت. وزّع أسطره على عدّة ملفات.`;
const tooManyRows = ({ max }: { max: number }) =>
  `يتجاوز هذا الملف ${max} سطر: استورد ${max} سطر على الأكثر في كل مرة.`;

const REFUSAL: RefusalTexts = {
  CSV_TOO_LARGE: tooLarge,
  FILE_TOO_LARGE: tooLarge,
  CSV_TOO_MANY_ROWS: tooManyRows,
  TOO_MANY_ROWS: tooManyRows,
  EMPTY_FILE: () => 'لا يحتوي هذا الملف على أي سطر للاستيراد تحت عناوين الأعمدة.',
  FILE_REQUIRED: () => 'اختر ملفًا للاستيراد.',
  IMPORT_FILE_UNREADABLE: () =>
    'تعذّرت قراءة هذا الملف. افتحه في برنامج الجداول ثم احفظه من جديد بصيغة Excel (.xlsx) أو CSV.',
  XLSX_PARSE_ERROR: () =>
    'تعذّرت قراءة ملف Excel هذا. احفظه من جديد بصيغة .xlsx أو CSV، ثم أعد المحاولة.',
  IMPORT_FILE_TOO_HEAVY: () =>
    'هذا الملف ثقيل جدًا. انسخ الأسطر المراد استيرادها فقط إلى ملف جديد، ثم أعد المحاولة.',
  IMPORT_CELLS_IN_ERROR: ({ cells, others }) =>
    `في هذا الملف خانات بها أخطاء: ${cells.join('، ')}${others > 0 ? ` و${others} أخرى` : ''}. صحّحها أو أفرغها، ثم أعد المحاولة.`,
  IMPORT_COLUMNS_MISSING: ({ columns }) =>
    `أعمدة غير موجودة في السطر الأول من الملف: ${columns.join('، ')}.`,
  IMPORT_BUSY: () => 'تجري قراءة ملف آخر. أعد المحاولة بعد دقيقة.',
  IMPORT_FAILED: () =>
    'فشل الاستيراد ولم يُحفظ شيء. تحقّق من الملف وأعد المحاولة، واتصل بالدعم إن استمرت المشكلة.',
  DEMO_SCHOOL_LIMIT: ({ max }) =>
    `تقبل المدرسة التجريبية ${max} شخصًا في كل ملف. أبقِ بعضهم فقط ثم أعد المحاولة.`,
};

export const ar: TextsOfALanguage = (say) => ({
  isRightToLeft: true,
  lists: { ...people(say), ...lessons(say), students: pupils(say), ...dailyLife(say) },
  help: {
    sheet: 'مساعدة',
    column: 'العمود',
    required: 'إجباري',
    expected: 'القيم المنتظرة',
    yes: 'نعم',
    no: 'لا',
  },
  words: { sexes: SEXES, relations: RELATIONS, regimes: REGIMES, directions: DIRECTIONS },
  either,
  titled: (title, remark) => `${title}: ${remark}`,
  separator: '؛ ',
  cell: CELL,
  line: LINE,
  known: KNOWN,
  name: names(say),
  allergy: ALLERGY,
  pupil: pupilRemarks(say),
  person: personRemarks(say),
  refusal: REFUSAL,
});
