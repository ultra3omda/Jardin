/**
 * What the sales team of Klasso works on: an agent, a school that has just signed and
 * people who asked for a demo. Everybody is invented. The seed only writes them when
 * it is asked to, never in production, where the team must see real people only.
 */
import { createId } from '@paralleldrive/cuid2';
import { Locale, Prisma, TenantType, UserRole, type PrismaClient } from '@prisma/client';

import type { DemoStatus } from '../../src/demo-requests/demo-status.util';
import type { StudentsCountRange } from '../../src/demo-requests/dto/demo-request.dto';
import { addDays, addMonths, clockAt, DEMO_TIME_ZONE, instantAt } from './demo-clock';
import { phoneNumber } from './shared/people';

type Db = Pick<PrismaClient, 'auditLog' | 'contract' | 'tenant' | 'user'>;

export const SALES_AGENT = {
  email: 'commercial@klasso.tn',
  firstName: 'Sami',
  lastName: 'Commercial',
  role: UserRole.COMMERCIAL,
};

/** Hidden from the platform like the demo schools, by the beginning of its slug. */
const SIGNED_SCHOOL = {
  slug: 'demo-lycee-avenir',
  name: 'Démo Lycée Avenir',
  type: TenantType.PRIMARY_SCHOOL,
};
const CONTRACT_REFERENCE = 'KL-2026-DEMO';

const REQUEST_ID_PREFIX = 'dr_seed_';
const FIRST_PROSPECT_LINE = 300;
const ASKED_AT = '11:20';
const ANSWERED_AT = '10:05';

interface ProspectPlan {
  key: string;
  firstName: string;
  lastName: string;
  schoolName: string;
  studentsCount: StudentsCountRange;
  locale: Locale;
  daysAgo: number;
  answer?: { status: DemoStatus; note: string };
}

/** The addresses end with `.example`, which nobody can own. */
const PROSPECTS: ProspectPlan[] = [
  {
    key: 'jasmins',
    firstName: 'Mongi',
    lastName: 'Chebil',
    schoolName: 'École Les Jasmins d’essai',
    studentsCount: '200-500',
    locale: 'fr',
    daysAgo: 14,
    answer: { status: 'CONTACTED', note: 'Premier appel fait : l’école regarde l’offre annuelle.' },
  },
  {
    key: 'manara',
    firstName: 'Radhia',
    lastName: 'Turki',
    schoolName: 'مدرسة المنارة التجريبية',
    studentsCount: '500+',
    locale: 'ar',
    daysAgo: 9,
    answer: { status: 'SCHEDULED', note: 'Démo fixée, avec la directrice et la comptable.' },
  },
  {
    key: 'coccinelles',
    firstName: 'Selma',
    lastName: 'Fourati',
    schoolName: 'Jardin Les Coccinelles d’essai',
    studentsCount: '50-200',
    locale: 'fr',
    daysAgo: 4,
  },
  {
    key: 'oliviers',
    firstName: 'Tahar',
    lastName: 'Mlika',
    schoolName: 'École Les Oliviers d’essai',
    studentsCount: '200-500',
    locale: 'fr',
    daysAgo: 1,
  },
];

export interface SalesContentCounts {
  requests: number;
  contracts: number;
  agents: number;
}

/** The school that signed stays: it is a demo school, which the platform hides. */
export async function removeSalesContent(db: Db): Promise<SalesContentCounts> {
  const requests = await removeProspects(db);
  const contracts = await db.contract.deleteMany({ where: { reference: CONTRACT_REFERENCE } });
  const agents = await db.user.deleteMany({
    where: { tenantId: null, email: SALES_AGENT.email, role: SALES_AGENT.role },
  });
  return { requests, contracts: contracts.count, agents: agents.count };
}

async function removeProspects(db: Db): Promise<number> {
  const { count } = await db.auditLog.deleteMany({
    where: {
      action: { in: ['demo.requested', 'demo.status_changed'] },
      metadata: { path: ['requestId'], string_starts_with: REQUEST_ID_PREFIX },
    },
  });
  return count;
}

/** Written again each time, so that the prospects stay recent. */
export async function writeSalesContent(
  db: Db,
  team: { agentId: string; superAdminId: string },
  now: Date,
): Promise<void> {
  const { today } = clockAt(now);
  await removeProspects(db);
  await db.auditLog.createMany({
    data: PROSPECTS.flatMap((plan, i) => requestRows(plan, i, today, team.superAdminId)),
  });
  await writeContract(db, team.agentId, today);
}

function requestRows(
  { key, daysAgo, answer, ...asked }: ProspectPlan,
  position: number,
  today: string,
  superAdminId: string,
): Prisma.AuditLogCreateManyInput[] {
  const requestId = `${REQUEST_ID_PREFIX}${key}`;
  const askedOn = addDays(today, -daysAgo);
  const contact = {
    email: `direction@${key}.example`,
    phone: phoneNumber(FIRST_PROSPECT_LINE + position),
  };
  const request = {
    id: createId(),
    action: 'demo.requested',
    resource: 'public',
    metadata: { requestId, ...asked, ...contact },
    createdAt: instantAt(askedOn, ASKED_AT),
  };
  if (!answer) return [request];
  const status = {
    id: createId(),
    action: 'demo.status_changed',
    resource: 'demo',
    userId: superAdminId,
    metadata: { requestId, ...answer },
    createdAt: instantAt(addDays(askedOn, 1), ANSWERED_AT),
  };
  return [request, status];
}

const SIGNED_DAYS_AGO = 12;
const MONTHS_OF_CONTRACT = 12;

async function writeContract(db: Db, agentId: string, today: string): Promise<void> {
  const { slug, ...school } = SIGNED_SCHOOL;
  const { id: tenantId } = await db.tenant.upsert({
    where: { slug },
    update: school,
    create: {
      id: createId(),
      slug,
      ...school,
      locale: Locale.fr,
      timezone: DEMO_TIME_ZONE,
      status: 'PENDING_ONBOARDING',
    },
    select: { id: true },
  });
  const startDate = addMonths(`${today.slice(0, 7)}-01`, 1);
  await db.contract.deleteMany({ where: { tenantId, reference: CONTRACT_REFERENCE } });
  await db.contract.create({
    data: {
      id: createId(),
      tenantId,
      reference: CONTRACT_REFERENCE,
      fileKey: `contracts/${slug}.pdf`,
      fileName: `contrat-${slug}.pdf`,
      signedAt: new Date(addDays(today, -SIGNED_DAYS_AGO)),
      startDate: new Date(startDate),
      endDate: new Date(addMonths(startDate, MONTHS_OF_CONTRACT)),
      notes: 'Contrat de démonstration.',
      createdById: agentId,
    },
  });
}
