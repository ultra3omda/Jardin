import type { Type } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { getMetadataStorage, validateSync } from 'class-validator';

import { FIXTURE_PASSWORD } from './accounts-harness';
import type { Route } from './routes';
import type { ModelName } from './schema';
import { emailOf, type Person } from './school';

/** What an id in a request stands for: a person of the school, or a row of a table. */
export type Target = Person | ModelName;

/** Chooses the id to put at a place of a request, such as `body.studentId`. */
export type Pick = (target: Target, place: string) => string;

export interface ExampleRequest {
  path: string;
  query: Record<string, unknown>;
  body?: Record<string, unknown>;
}

/** The rows of `/students/:id`, by the part of the path before the id. */
const RESOURCES: Record<string, Target> = {
  activities: 'Activity',
  announcements: 'Announcement',
  appointments: 'Appointment',
  attendance: 'Attendance',
  'bus-routes': 'BusRoute',
  calendar: 'SchoolCalendarEvent',
  'canteen-menus': 'CanteenMenu',
  'cash-register': 'CashRegisterSession',
  classes: 'Class',
  closures: 'CashRegisterSession',
  contracts: 'EmploymentContract',
  conversations: 'Conversation',
  discipline: 'DisciplineIncident',
  dishes: 'Dish',
  evaluations: 'Evaluation',
  expenses: 'Expense',
  'fee-assignments': 'FeeAssignment',
  'fee-types': 'FeeType',
  'grade-periods': 'GradePeriod',
  'health-records': 'HealthRecord',
  homework: 'Homework',
  'infirmary-visits': 'InfirmaryVisit',
  installments: 'FeeInstallment',
  invoices: 'Invoice',
  journal: 'DailyLogEntry',
  leaves: 'LeaveRequest',
  'meal-plans': 'MealPlan',
  notifications: 'Notification',
  observations: 'Observation',
  'parent-relations': 'ParentStudent',
  parents: 'PARENT',
  payslips: 'Payslip',
  reservations: 'CanteenReservation',
  'safety-drills': 'SafetyDrill',
  'security-incidents': 'SecurityIncident',
  sessions: 'RefreshToken',
  slots: 'AppointmentSlot',
  staff: 'STAFF',
  students: 'Student',
  subjects: 'Subject',
  suppliers: 'Supplier',
  teachers: 'TEACHER',
  'transport-assignments': 'TransportAssignment',
  vaccinations: 'Vaccination',
  'visitor-logs': 'VisitorLog',
};

/** The rows of an id that has a name of its own, in a path, a query or a body. */
const NAMED_IDS: Record<string, Target> = {
  assignmentId: 'ClassTeacher',
  classId: 'Class',
  componentId: 'PayslipComponent',
  conversationId: 'Conversation',
  feeTypeId: 'FeeType',
  gradePeriodId: 'GradePeriod',
  installmentIds: 'FeeInstallment',
  parentUserId: 'PARENT',
  paymentId: 'Payment',
  'promote/:logId': 'ClassPromotionLog',
  recipientUserId: 'STAFF',
  responsibleUserId: 'TEACHER',
  routeId: 'BusRoute',
  slotId: 'AppointmentSlot',
  staffUserId: 'TEACHER',
  stepId: 'ContractSalaryStep',
  stopId: 'BusStop',
  studentId: 'Student',
  studentIds: 'Student',
  subjectId: 'Subject',
  subjectIds: 'Subject',
  supplierId: 'Supplier',
  teacherUserId: 'TEACHER',
  'timeslots/:slotId': 'TimeSlot',
  typeId: 'AppointmentType',
  userId: 'TEACHER',
};

/** The parts of a path that are not an id. */
const CHOICES: Record<string, string> = { entity: 'classes', slug: 'une-ecole' };

const TODAY = new Date().toISOString().slice(0, 10);

type Value = string | ((pick: Pick, place: string) => unknown);

/** Fields that need more than what their rules ask for, by name or by class and name. */
const VALUES: Record<string, Value> = {
  'AttachmentUrlDto.contentType': 'application/pdf',
  // What is counted is not what the movements say: somebody has to say why.
  'CloseSessionDto.notes': () => 'Un billet manque',
  // Its rules let it out, for somebody without access to Klasso: this one has it.
  'CreateStaffDto.email': () => 'personne@example.test',
  // A leave of long ago is refused: this one is for today.
  // Within the contract that every school has.
  'ChangeSalaryDto.effectiveOn': () => TODAY,
  'CreateLeaveRequestDto.endDate': () => TODAY,
  'CreateLeaveRequestDto.startDate': () => TODAY,
  // The rules of a month of long ago are not known.
  'SimulatePayslipDto.period': () => TODAY.slice(0, 'YYYY-MM'.length),
  'UpdateEmployeeFileDto.jobTitle': () => 'Cuisinière',
  'UpdateEmployerProfileDto.legalName': () => 'Société El Amal',
  // A day with nothing on it is refused.
  'CreateDailyLogDto.generalNote': () => 'Une belle journée',
  'DocumentLinkRequestDto.path': (pick, place) =>
    `/api/billing/invoices/${pick('Invoice', place)}/pdf`,
  // The day of the roll call that every school has.
  'FillFromAttendanceQueryDto.date': () => '2025-10-10',
  'PromoteDto.mapping': (pick, place) => ({ [pick('Class', place)]: 'GRADUATED' }),
  // The one change a parent may make.
  'UpdateReservationDto.status': 'CANCELLED',
  contentType: 'image/jpeg',
  currentPassword: FIXTURE_PASSWORD,
  date: '2025-10-20',
  endDate: '2025-10-22',
  endsAt: '2099-01-01T10:00:00.000Z',
  from: '2025-10-20',
  fromYear: '2025-2026',
  method: 'cash',
  observedAt: '2025-10-20',
  paidAt: '2025-10-20',
  parentEmail: (pick, place) => emailOf(pick('PARENT', place)),
  periodEnd: '11:00',
  periodStart: '10:00',
  schoolYear: '2025-2026',
  // Its rules let it out, so that the refusal can say what to do: every upload needs it.
  size: () => 184_320,
  startDate: '2025-10-20',
  startsAt: '2099-01-01T09:00:00.000Z',
  to: '2025-10-22',
  toYear: '2026-2027',
};

/** The first one that the rules of a field accept is used. */
const SAMPLES = [
  'Un texte de test',
  1,
  10,
  true,
  '2025-10-20',
  '2025-10-20T09:00:00.000Z',
  '2025-11',
  '2025-2026',
  '08:00',
  'https://example.test/file.pdf',
  'personne@example.test',
  '#1a2b3c',
  'ExponentPushToken[abcdefghijklmnopqrstuv]',
];

/** A request the route accepts, with the ids `pick` chooses. */
export function exampleRequest(route: Route, pick: Pick): ExampleRequest {
  const segments = route.path.split('/').map((segment, position, all) => {
    if (!segment.startsWith(':')) return segment;
    const name = segment.slice(1);
    return CHOICES[name] ?? pick(targetOf(route, name, all[position - 1]!), `path.${name}`);
  });
  const queryEntries = route.queryNames.map((name) => {
    const target = NAMED_IDS[name];
    return [name, target ? pick(target, `query.${name}`) : VALUES[name]];
  });
  return {
    path: segments.join('/'),
    query: {
      ...(route.query && exampleOf(route.query, 'query', pick)),
      ...(Object.fromEntries(queryEntries) as Record<string, unknown>),
    },
    body: route.body && exampleOf(route.body, 'body', pick),
  };
}

function targetOf(route: Route, param: string, before: string): Target {
  const target =
    param === 'id' ? RESOURCES[before] : (NAMED_IDS[`${before}/:${param}`] ?? NAMED_IDS[param]);
  if (!target) throw new Error(`${route.name}: say in requests.ts what row :${param} is`);
  return target;
}

type Rule = ReturnType<
  ReturnType<typeof getMetadataStorage>['getTargetValidationMetadatas']
>[number];

function exampleOf(dto: Type, place: string, pick: Pick): Record<string, unknown> {
  const storage = getMetadataStorage();
  const rules = storage.getTargetValidationMetadatas(dto, '', false, false);
  const fields = Object.entries(storage.groupByPropertyName(rules)).flatMap(([name, own]) => {
    const value = valueOf(dto, name, own, `${place}.${name}`, pick);
    return value === undefined ? [] : [[name, value]];
  });
  return Object.fromEntries(fields) as Record<string, unknown>;
}

function valueOf(dto: Type, name: string, rules: Rule[], place: string, pick: Pick): unknown {
  const has = (rule: string): boolean => rules.some((r) => r.name === rule || r.type === rule);
  const isList = has('isArray') || rules.some(({ each }) => each);
  const listed = (value: unknown): unknown => (isList ? [value] : value);

  const target = NAMED_IDS[name];
  if (target) return listed(pick(target, place));
  const given = VALUES[`${dto.name}.${name}`] ?? VALUES[name];
  if (typeof given === 'function') return given(pick, place);
  if (has('conditionalValidation')) return undefined;
  if (has('nestedValidation')) return listed(exampleOf(nestedType(dto, name), place, pick));
  if (given) return listed(given);
  const choices = rules.find((rule) => rule.name === 'isEnum' || rule.name === 'isIn');
  const samples = choices ? Object.values(choices.constraints[0] as object) : SAMPLES;
  const value = samples.map(listed).find((sample) => isAccepted(dto, name, sample));
  if (value === undefined) throw new Error(`No sample for ${dto.name}.${name}: add one here`);
  return value;
}

/** The class that `@Type()` gives to a field. */
function nestedType(dto: Type, name: string): Type {
  const { [name]: field } = plainToInstance(dto, { [name]: {} }) as Record<string, object>;
  if (field?.constructor === Object) throw new Error(`${dto.name}.${name} has no @Type`);
  return field!.constructor as Type;
}

function isAccepted(dto: Type, name: string, value: unknown): boolean {
  const errors = validateSync(Object.assign(new dto() as object, { [name]: value }));
  return !errors.some(({ property }) => property === name);
}
