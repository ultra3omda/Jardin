/** What the tests of an import plan start from: invented rows, and what Klasso already has. */
import type { EducakidsExport, ExportedPupil } from '../../src/imports/educakids/export-files';
import { readPaymentFiles } from '../../src/imports/educakids/payment-rows';
import { buildPlan, type ImportPlan } from '../../src/imports/educakids/plan';
import type {
  KnownPayment,
  KnownPupil,
  SchoolSnapshot,
} from '../../src/imports/educakids/school-snapshot';

const TODAY = '2026-12-23';

/** A pupil of the export, the family name first. */
export const listed = (
  ekId: string,
  name: string,
  group = 'Jardin 3 ans: Les Essais',
): ExportedPupil => ({
  line: Number(ekId),
  ekId,
  groupId: group,
  groupLabel: group,
  name,
  birthDate: '2021-03-04',
  phone: '',
  sex: 'M',
});

/** A payment of the export, the first name first. */
export const paid = (name: string, level = 'Jardin 3 ans') => ({
  col0: name,
  col1: level,
  col2: 'Les Essais',
  col3: 150,
  col4: 'Scolarité',
  col5: 'February',
  col7: '2026-02-11Z',
});

export const inKlasso = (id: string, data: Partial<KnownPupil> = {}): KnownPupil => ({
  id,
  ekId: id,
  firstName: 'Adam',
  lastName: 'Doublefam',
  dateOfBirth: '2021-03-04',
  sex: 'M',
  classId: null,
  classroom: '',
  classYear: null,
  parentEmail: '',
  hasLeft: false,
  parentIds: [],
  editedFields: new Set(),
  ...data,
});

/** `id-1`, `id-2`… */
export function idMaker(): () => string {
  let made = 0;
  return () => `id-${++made}`;
}

export function planOf(
  content: Partial<EducakidsExport>,
  school: Partial<SchoolSnapshot>,
  newId = idMaker(),
): ImportPlan {
  const read = { manifest: null, pupils: [], teachers: [], cash: [], cheques: [], ...content };
  const empty = { classes: [], pupils: [], parents: [], teachers: [], payments: [] };
  const sets = { otherAddresses: new Set<string>(), closedAccess: new Set<string>() };
  return buildPlan(
    read,
    { tenantId: 'school', ...empty, ...sets, ...school },
    {
      year: { schoolYear: '2026-2027', origin: 'today', isUnusual: false },
      files: readPaymentFiles(read, TODAY),
      today: TODAY,
      timeZone: 'Africa/Tunis',
      defaultSex: null,
      newId,
    },
  );
}

/** The invoices a plan writes, as the next import finds them. */
export const written = ({ payments }: ImportPlan): KnownPayment[] =>
  payments.create.map(
    ({ invoiceId, externalRef, pupilId, title, millimes, dueOn, settlement }) => ({
      ...{ invoiceId, ref: externalRef, pupilId, title, millimes, dueOn },
      status: 'PAID',
      paidOn: settlement.paidOn,
      issuedOn: settlement.paidOn,
      hasLine: true,
      settlements: [{ id: invoiceId, paidOn: settlement.paidOn, notes: settlement.notes }],
    }),
  );
