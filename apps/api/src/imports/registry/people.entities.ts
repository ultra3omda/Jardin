import { UserRole } from '@prisma/client';
import { z } from 'zod';

import type { SchoolAccountRole } from '../../users/accounts/school-account.roles';
import type { CellReader } from '../cell-reader';
import type { ImportColumn, PeopleEntity } from '../import-types';
import { namedColumns } from '../named-columns';
import { readRows } from '../read-rows';
import type { ListId } from '../texts';

const MAX_NAME = 100;

const rowSchema = (read: CellReader) =>
  z.object({
    firstName: read.words(MAX_NAME),
    lastName: read.words(MAX_NAME),
    email: read.emailAddress(),
  });

const columns: ImportColumn[] = ['firstName', 'lastName', 'email'].map((key) => ({
  key,
  required: true,
}));

/** People of the school: each one gets an account of that role. */
const peopleEntity = (id: ListId, accountRole: SchoolAccountRole): PeopleEntity => ({
  kind: 'people',
  id,
  accountRole,
  roles: [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN],
  columns,
  read: (sheet, texts) =>
    readRows({ columns: namedColumns({ id, columns }, texts), rowSchema }, sheet, texts),
});

export const PARENTS_ENTITY = peopleEntity('parents', UserRole.PARENT);
export const TEACHERS_ENTITY = peopleEntity('teachers', UserRole.TEACHER);
export const STAFF_ENTITY = peopleEntity('staff', UserRole.STAFF);
