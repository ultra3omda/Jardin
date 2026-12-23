import type { StudentChanges, StudentFile } from '@/lib/api/students';
import type { EditStudentFormValues } from '@/lib/validation/student.schemas';

/** The file as the form shows it: an empty text where nothing is recorded. */
export function toFormValues(file: StudentFile): EditStudentFormValues {
  return {
    firstName: file.firstName,
    lastName: file.lastName,
    dateOfBirth: file.dateOfBirth,
    sex: file.sex,
    nationality: file.nationality ?? '',
    motherTongue: file.motherTongue ?? '',
    classId: file.classId ?? '',
    status: file.status,
    enrollmentDate: file.enrollmentDate,
    previousSchooling: file.previousSchooling ?? '',
    parentEmail: file.parentEmail ?? '',
    siblingsCount: file.siblingsCount,
    addressLine: file.addressLine ?? '',
    city: file.city ?? '',
    postalCode: file.postalCode ?? '',
    country: file.country ?? '',
    medicalNotes: file.medicalNotes ?? '',
  };
}

/**
 * The fields that were touched, and only those: what somebody else changes at the same
 * time is not undone. An emptied field is sent as `null`, which erases it.
 */
export function toChanges(
  values: EditStudentFormValues,
  touched: Partial<Record<keyof EditStudentFormValues, boolean>>,
): StudentChanges {
  const changes = Object.entries(values)
    .filter(([name]) => touched[name as keyof EditStudentFormValues])
    .map(([name, value]) => [name, value === '' ? null : value]);
  return Object.fromEntries(changes) as StudentChanges;
}
