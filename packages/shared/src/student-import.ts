import type { Locale } from './index';

/** The columns of a pupils' file, in the order of the model that is handed over. */
export const STUDENT_IMPORT_FIELDS = [
  'firstName',
  'lastName',
  'dateOfBirth',
  'sex',
  'classroom',
  'parentEmail',
  'relationType',
  'schoolYear',
  'nationality',
  'city',
  'country',
  'motherTongue',
  'siblingsCount',
] as const;

export type StudentImportField = (typeof STUDENT_IMPORT_FIELDS)[number];

/**
 * The headings of the model, in the language of whoever asks for it. The import reads those of
 * every language: a file made by one member of the direction can be sent by another.
 */
export const STUDENT_IMPORT_HEADINGS: Record<Locale, Record<StudentImportField, string>> = {
  fr: {
    firstName: 'Prénom',
    lastName: 'Nom',
    dateOfBirth: 'Date de naissance',
    sex: 'Sexe',
    classroom: 'Classe',
    parentEmail: 'Email parent',
    relationType: 'Lien parent',
    schoolYear: 'Année scolaire',
    nationality: 'Nationalité',
    city: 'Ville',
    country: 'Pays',
    motherTongue: 'Langue maternelle',
    siblingsCount: 'Frères et sœurs',
  },
  en: {
    firstName: 'First name',
    lastName: 'Last name',
    dateOfBirth: 'Date of birth',
    sex: 'Sex',
    classroom: 'Class',
    parentEmail: 'Parent email',
    relationType: 'Relationship',
    schoolYear: 'School year',
    nationality: 'Nationality',
    city: 'Town',
    country: 'Country',
    motherTongue: 'First language',
    siblingsCount: 'Brothers and sisters',
  },
  es: {
    firstName: 'Nombre',
    lastName: 'Apellidos',
    dateOfBirth: 'Fecha de nacimiento',
    sex: 'Sexo',
    classroom: 'Clase',
    parentEmail: 'Correo del familiar',
    relationType: 'Parentesco',
    schoolYear: 'Curso escolar',
    nationality: 'Nacionalidad',
    city: 'Ciudad',
    country: 'País',
    motherTongue: 'Lengua materna',
    siblingsCount: 'Hermanos y hermanas',
  },
  ar: {
    firstName: 'الاسم',
    lastName: 'اللقب',
    dateOfBirth: 'تاريخ الولادة',
    sex: 'الجنس',
    classroom: 'القسم',
    parentEmail: 'بريد الوليّ',
    relationType: 'صلة القرابة',
    schoolYear: 'السنة الدراسية',
    nationality: 'الجنسية',
    city: 'المدينة',
    country: 'البلد',
    motherTongue: 'اللغة الأم',
    siblingsCount: 'الإخوة والأخوات',
  },
};

/** Who the parent is to the child, as the model writes it and as the import reads it. */
export const STUDENT_IMPORT_RELATIONS: Record<
  Locale,
  Record<'MOTHER' | 'FATHER' | 'LEGAL_GUARDIAN' | 'OTHER', string>
> = {
  fr: { MOTHER: 'Mère', FATHER: 'Père', LEGAL_GUARDIAN: 'Tuteur légal', OTHER: 'Autre' },
  en: { MOTHER: 'Mother', FATHER: 'Father', LEGAL_GUARDIAN: 'Legal guardian', OTHER: 'Other' },
  es: { MOTHER: 'Madre', FATHER: 'Padre', LEGAL_GUARDIAN: 'Tutor legal', OTHER: 'Otro' },
  ar: { MOTHER: 'الأم', FATHER: 'الأب', LEGAL_GUARDIAN: 'الوصيّ القانوني', OTHER: 'آخر' },
};
