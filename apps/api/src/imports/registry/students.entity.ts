import { STUDENT_IMPORT_FIELDS } from '@ecole-saas/shared';
import { UserRole } from '@prisma/client';

import {
  IMPORT_LABELS,
  REQUIRED_FIELDS,
  type ImportField,
} from '../../students/import/import-columns';
import type { ImportColumn, PupilsEntity } from '../import-types';

/** What the template shows for each column of the pupils' own import. */
const EXAMPLES: Record<ImportField, Pick<ImportColumn, 'example' | 'hint'>> = {
  firstName: { example: 'Lina' },
  lastName: { example: 'Ben Ali' },
  dateOfBirth: { example: '15/09/2018', hint: 'Jour/mois/année' },
  sex: { example: 'F', hint: 'M ou F' },
  classroom: { example: 'CP-A', hint: 'Nom d’une classe déjà créée' },
  parentEmail: {
    example: 'sami.benali@exemple.tn',
    hint: 'L’élève est rattaché à ce parent dès que son compte existe.',
  },
  relationType: { example: 'Mère', hint: 'Père, Mère, Tuteur ou Autre' },
  schoolYear: { example: '', hint: '2026-2027 par exemple. Vide : l’année en cours.' },
  nationality: { example: 'TN', hint: 'Code du pays en deux lettres' },
  city: { example: 'Tunis' },
  country: { example: 'TN', hint: 'Code du pays en deux lettres' },
  motherTongue: { example: 'ar', hint: 'Code de la langue en deux lettres' },
  siblingsCount: { example: '0' },
};

/** Read and written by `StudentsBulkImportService`: a pupil is enrolled in one way only. */
export const STUDENTS_ENTITY: PupilsEntity = {
  kind: 'pupils',
  id: 'students',
  label: 'Élèves',
  roles: [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN],
  // Held to by the service itself.
  maxRows: 1000,
  columns: STUDENT_IMPORT_FIELDS.map((key) => ({
    key,
    label: IMPORT_LABELS[key],
    required: REQUIRED_FIELDS.has(key),
    ...EXAMPLES[key],
  })),
};
