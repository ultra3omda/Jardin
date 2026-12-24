import { z } from 'zod';

import { say } from './say';

/**
 * V2 — Module Élèves : règles des formulaires web, celles de `CreateStudentDto` et
 * `UpdateStudentDto` côté API (apps/api/src/students/dto/student.dto.ts).
 * Un champ vide est un texte vide : l'API reçoit `null`, qui efface la valeur.
 */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SIBLINGS = 20;

const text = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => text(max).min(1);
const day = z.string().refine((typed) => ISO_DATE.test(typed), say('day'));
const contactEmail = z.string().trim().email().max(254);

/** What the creation and the edition both ask. */
const studentFields = z.object({
  firstName: requiredText(100),
  lastName: requiredText(100),
  dateOfBirth: day,
  sex: z.enum(['M', 'F']),
  nationality: text(2),
  motherTongue: text(2),
  previousSchooling: text(1000),
  siblingsCount: z.number().int().min(0).max(MAX_SIBLINGS),
  addressLine: text(200),
  city: text(100),
  postalCode: text(20),
  country: text(2),
  medicalNotes: text(2000),
});

/** An enrolment: the pupil gets a class and is linked to the account of a parent. */
export const createStudentSchema = studentFields.extend({
  classId: z.string().min(1),
  /** Today when left empty. */
  enrollmentDate: day.or(z.literal('')),
  /** The address of the chosen account. */
  parentEmail: z.string().min(1),
  parentRelationType: z.enum(['FATHER', 'MOTHER', 'LEGAL_GUARDIAN', 'OTHER']),
});

/** `hasContact`: an address can be replaced, but not removed once there is one. */
export const editStudentSchema = ({ hasContact }: { hasContact: boolean }) =>
  studentFields.extend({
    /** Empty for a pupil without a class. */
    classId: z.string(),
    status: z.enum(['ACTIVE', 'ALUMNI']),
    enrollmentDate: day,
    parentEmail: hasContact ? contactEmail : contactEmail.or(z.literal('')),
  });

export type StudentFields = z.infer<typeof studentFields>;
export type CreateStudentFormValues = z.infer<typeof createStudentSchema>;
export type EditStudentFormValues = z.infer<ReturnType<typeof editStudentSchema>>;
