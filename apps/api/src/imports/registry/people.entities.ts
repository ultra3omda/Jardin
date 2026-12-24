import { UserRole } from '@prisma/client';
import { z } from 'zod';

import type { SchoolAccountRole } from '../../users/accounts/school-account.roles';
import type { ImportColumn, PeopleEntity } from '../import-types';
import { emailAddress, words } from '../read-cells';
import { readRows } from '../read-rows';

const MAX_NAME = 100;

const personRow = z.object({
  firstName: words(MAX_NAME),
  lastName: words(MAX_NAME),
  email: emailAddress,
});

const columns: ImportColumn[] = [
  { key: 'firstName', label: 'Prénom', required: true, example: 'Sami' },
  { key: 'lastName', label: 'Nom', required: true, example: 'Ben Ali' },
  {
    key: 'email',
    label: 'Email',
    required: true,
    example: 'sami.benali@exemple.tn',
    hint: 'Une adresse par personne : elle sert à se connecter.',
  },
];

/** People of the school: each one gets an account of that role. */
const peopleEntity = (id: string, label: string, accountRole: SchoolAccountRole): PeopleEntity => ({
  kind: 'people',
  id,
  label,
  accountRole,
  roles: [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN],
  columns,
  read: (sheet) => readRows({ columns, rowSchema: personRow }, sheet),
});

export const PARENTS_ENTITY = peopleEntity('parents', 'Parents', UserRole.PARENT);
export const TEACHERS_ENTITY = peopleEntity('teachers', 'Enseignants', UserRole.TEACHER);
export const STAFF_ENTITY = peopleEntity('staff', 'Personnel', UserRole.STAFF);
