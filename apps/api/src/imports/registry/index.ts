import type { ImportEntity } from '../import-types';
import { CLASSES_ENTITY, GRADE_PERIODS_ENTITY, SUBJECTS_ENTITY } from './academic.entities';
import { MEAL_PLANS_ENTITY } from './diets.entity';
import { PARENTS_ENTITY, STAFF_ENTITY, TEACHERS_ENTITY } from './people.entities';
import { BUS_ROUTES_ENTITY, TRANSPORT_ASSIGNMENTS_ENTITY } from './school-life.entities';
import { STUDENTS_ENTITY } from './students.entity';

/**
 * The full set of importable entities. Order is the recommended import order
 * (dependencies first: accounts + classes before students; routes before
 * transport assignments). Adding a module = adding one entry here.
 */
export const IMPORT_ENTITIES: ImportEntity[] = [
  PARENTS_ENTITY,
  TEACHERS_ENTITY,
  STAFF_ENTITY,
  CLASSES_ENTITY,
  SUBJECTS_ENTITY,
  GRADE_PERIODS_ENTITY,
  STUDENTS_ENTITY,
  MEAL_PLANS_ENTITY,
  BUS_ROUTES_ENTITY,
  TRANSPORT_ASSIGNMENTS_ENTITY,
];

export function getImportEntity(id: string): ImportEntity | undefined {
  return IMPORT_ENTITIES.find((e) => e.id === id);
}
