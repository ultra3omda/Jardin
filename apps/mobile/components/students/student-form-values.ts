import type { CreateStudentInput, StudentFile, UpdateStudentInput } from '@/lib/api/students';
import { isCalendarDay } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { WITHOUT_CLASS } from './class-picker';

/** What is typed in the form of a pupil: text only, as the fields hold it. */
export interface StudentFormValues {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: string;
  classId: string;
  enrollmentDate: string;
  parentEmail: string;
  parentRelationType: string;
  siblingsCount: string;
  addressLine: string;
  city: string;
  medicalNotes: string;
}

export type StudentFormErrors = Partial<Record<keyof StudentFormValues, string>>;

export function valuesOf(student?: StudentFile): StudentFormValues {
  return {
    firstName: student?.firstName ?? '',
    lastName: student?.lastName ?? '',
    dateOfBirth: student?.dateOfBirth.slice(0, 10) ?? '',
    sex: student?.sex ?? '',
    classId: student?.classId ?? WITHOUT_CLASS,
    enrollmentDate: student?.enrollmentDate.slice(0, 10) ?? '',
    parentEmail: student?.parentEmail ?? '',
    parentRelationType: 'MOTHER',
    siblingsCount: String(student?.siblingsCount ?? 0),
    addressLine: student?.addressLine ?? '',
    city: student?.city ?? '',
    medicalNotes: student?.medicalNotes ?? '',
  };
}

export function errorsOf(values: StudentFormValues, mode: 'create' | 'edit'): StudentFormErrors {
  const { firstName, lastName, dateOfBirth, sex, classId, enrollmentDate, parentEmail } = values;
  const isNew = mode === 'create';
  const isWrong = (day: string) => !isCalendarDay(day);
  return {
    ...(!firstName.trim() && { firstName: i18n.t('fields.needed.firstName') }),
    ...(!lastName.trim() && { lastName: i18n.t('fields.needed.lastName') }),
    ...(isWrong(dateOfBirth) && { dateOfBirth: i18n.t('fields.writeDate') }),
    ...(!sex && { sex: i18n.t('fields.needed.sex') }),
    ...(isNew && !classId && { classId: i18n.t('fields.needed.class') }),
    ...(isNew && !parentEmail && { parentEmail: i18n.t('fields.needed.parent') }),
    // A new pupil is enrolled today when it is left empty.
    ...(!isNew && !enrollmentDate && { enrollmentDate: i18n.t('fields.needed.enrolmentDate') }),
    ...(enrollmentDate &&
      isWrong(enrollmentDate) && { enrollmentDate: i18n.t('fields.writeDate') }),
  };
}

export function toNewStudent(values: StudentFormValues): CreateStudentInput {
  const { addressLine, city, medicalNotes, classId, ...file } = toFile(values);
  return {
    ...file,
    classId: classId ?? undefined,
    parentEmail: values.parentEmail,
    parentRelationType: values.parentRelationType as CreateStudentInput['parentRelationType'],
    addressLine: addressLine ?? undefined,
    city: city ?? undefined,
    medicalNotes: medicalNotes ?? undefined,
  };
}

/** What was changed, and nothing else. What was erased is `null`, which empties it. */
export function changesOf(before: StudentFormValues, after: StudentFormValues): UpdateStudentInput {
  const former = toFile(before);
  const isChanged = ([field, value]: [string, unknown]) =>
    value !== former[field as keyof typeof former];
  return Object.fromEntries(Object.entries(toFile(after)).filter(isChanged));
}

/** The values as the school keeps them. The parents are links, not a part of the file. */
function toFile(values: StudentFormValues) {
  const siblings = parseInt(values.siblingsCount, 10);
  const orNothing = (text: string) => text.trim() || null;
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    dateOfBirth: values.dateOfBirth,
    sex: values.sex as StudentFile['sex'],
    classId: values.classId || null,
    enrollmentDate: values.enrollmentDate || undefined,
    siblingsCount: Number.isFinite(siblings) ? siblings : 0,
    addressLine: orNothing(values.addressLine),
    city: orNothing(values.city),
    medicalNotes: orNothing(values.medicalNotes),
  };
}
