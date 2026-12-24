/** Invented pupils, as an export lists them and as Klasso knows them. */
import type { ExportedPupil } from '../../src/imports/educakids/export-files';
import {
  planPupils,
  type PupilsInput,
  type PupilsPlan,
} from '../../src/imports/educakids/plan-pupils';
import type { KnownPupil } from '../../src/imports/educakids/school-snapshot';

export const row = (ekId: string | null, data: Partial<ExportedPupil> = {}): ExportedPupil => ({
  line: 7,
  ekId,
  groupId: '710',
  groupLabel: 'Jardin 3 ans: Les Essais',
  name: 'Testfam Sami',
  birthDate: '2021-03-04',
  phone: '20123456',
  sex: 'M',
  ...data,
});

/** A pupil an earlier import wrote, and that nobody touched since. */
export const known = (ekId: string | null, data: Partial<KnownPupil> = {}): KnownPupil => ({
  id: `pupil-${ekId ?? 'by-hand'}`,
  ekId,
  firstName: 'Sami',
  lastName: 'Testfam',
  dateOfBirth: '2021-03-04',
  sex: 'M',
  classId: 'c1',
  classroom: 'Les Essais',
  classYear: '2026-2027',
  parentEmail: '',
  hasLeft: false,
  parentIds: [],
  editedFields: new Set(),
  ...data,
});

export function plan(rows: ExportedPupil[], input: Partial<PupilsInput> = {}): PupilsPlan {
  let created = 0;
  return planPupils({
    rows,
    paymentNames: [],
    pupils: [],
    classOf: () => ({ id: 'c1', name: 'Les Essais' }),
    schoolYear: '2026-2027',
    today: '2026-12-23',
    defaultSex: null,
    newId: () => `new-${++created}`,
    ...input,
  });
}

export const codes = ({ remarks }: PupilsPlan) =>
  remarks.map(({ code, item }) => `${code} ${item}`);
