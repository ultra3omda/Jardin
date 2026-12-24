import type { StudentFile } from '@/lib/api/students';

/** The complete file of a pupil of CP-A, as the direction gets it. */
export function aStudentFile(overrides: Partial<StudentFile> = {}): StudentFile {
  return {
    id: 's1',
    tenantId: 't1',
    firstName: 'Lina',
    lastName: 'Ben Ali',
    dateOfBirth: '2019-03-08',
    sex: 'F',
    nationality: 'TN',
    motherTongue: 'ar',
    classroom: 'CP-A',
    classId: 'c1',
    class: { id: 'c1', name: 'CP-A', level: 'CP' },
    enrollmentDate: '2025-09-01',
    previousSchooling: 'Jardin des Oliviers',
    parentEmail: 'mere@famille.test',
    siblingsCount: 1,
    addressLine: '12 rue des Orangers',
    city: 'Tunis',
    postalCode: '1000',
    country: 'TN',
    medicalNotes: 'Allergie aux arachides',
    photoUrl: null,
    status: 'ACTIVE',
    archivedAt: null,
    createdAt: '2025-09-01T08:00:00.000Z',
    updatedAt: '2025-09-01T08:00:00.000Z',
    ...overrides,
  };
}

export const CLASSES = [
  { id: 'c0', name: 'CP-A', level: 'CP', schoolYear: '2025-2026' },
  { id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c2', name: 'CP-B', level: 'CP', schoolYear: '2026-2027' },
  { id: 'c9', name: 'CE1-A', level: 'CE1', schoolYear: '2027-2028' },
];
