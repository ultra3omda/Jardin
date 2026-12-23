import { UserRole } from '@prisma/client';
import { z } from 'zod';

import type { SchoolAccountRole } from '../../users/accounts/school-account.roles';
import type { ImportEntityDef } from '../import-types';

const emailRow = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
});
type PersonRow = z.infer<typeof emailRow>;

/** An entity whose rows are people: each one opens an account of that role. */
export interface PeopleEntityDef extends ImportEntityDef<PersonRow> {
  accountRole: SchoolAccountRole;
}

export function isPeopleEntity(entity: ImportEntityDef): entity is PeopleEntityDef & ImportEntityDef {
  return 'accountRole' in entity;
}

/** Builds a User-account import entity (parent / teacher / staff). */
function peopleEntity(
  id: string,
  label: string,
  role: SchoolAccountRole,
): PeopleEntityDef {
  return {
    id,
    label,
    accountRole: role,
    roles: [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN],
    columns: [
      { key: 'firstName', label: 'Prénom', required: true, example: 'Sami' },
      { key: 'lastName', label: 'Nom', required: true, example: 'Ben Ali' },
      {
        key: 'email',
        label: 'Email',
        required: true,
        example: `${id.slice(0, 4)}@exemple.tn`,
        hint: 'Adresse unique. Sert d’identifiant de connexion.',
      },
    ],
    rowSchema: emailRow,
    // Each account gets a password of its own, and hashing a whole school takes
    // minutes: ImportsService hands these rows to BulkAccountsService, which
    // does it before opening the transaction this method would run in.
    insert: () => Promise.reject(new Error(`"${id}" rows go through BulkAccountsService.`)),
  };
}

export const PARENTS_ENTITY = peopleEntity('parents', 'Parents', UserRole.PARENT);
export const TEACHERS_ENTITY = peopleEntity('teachers', 'Enseignants', UserRole.TEACHER);
export const STAFF_ENTITY = peopleEntity('staff', 'Personnel', UserRole.STAFF);
