/** Everything a demo school holds on a given day, as rows ready to be written. */
import { TenantType, type SubscriptionPlan } from '@prisma/client';

import { DEMO_TENANT_MAP } from '../../src/demo-login/demo-login.tenants';
import type { DemoSchool, SchoolPlan } from './demo-school';
import { nurseryLifeRows } from './nursery/nursery-life';
import { NURSERY_PLAN } from './nursery/nursery-plan';
import { nurseryServiceRows } from './nursery/nursery-services';
import { routineRows } from './nursery/routine';
import { disciplineRows } from './primary/discipline';
import { homeworkRows } from './primary/homework';
import { markRows } from './primary/marks';
import { primaryLifeRows } from './primary/primary-life';
import { PRIMARY_PLAN } from './primary/primary-plan';
import { primaryServiceRows } from './primary/primary-services';
import { subjectRows } from './primary/subjects';
import { mergeRows, type SchoolRows } from './school-rows';
import { peopleRows } from './shared/people';
import { registerRows } from './shared/presence';

export interface ContentSettings {
  /** What Klasso sells to the school. */
  plan: Pick<SubscriptionPlan, 'id' | 'price'>;
  /** The one of every account of the demo; nobody needs it to open the demo. */
  passwordHash: string;
}

const PLANS = [PRIMARY_PLAN, NURSERY_PLAN];

export function planOf(slug: DemoSchool['slug']): SchoolPlan {
  const { type } = DEMO_TENANT_MAP[slug];
  const plan = PLANS.find((candidate) => candidate.type === type);
  if (!plan) throw new Error(`No demo school is written for the type ${type}`);
  return plan;
}

export function schoolRows(school: DemoSchool, settings: ContentSettings): SchoolRows {
  return mergeRows(
    peopleRows(school, settings.passwordHash),
    registerRows(school),
    ...(school.plan.type === TenantType.KINDERGARTEN ? nurseryRows(school) : primaryRows(school)),
  );
}

/** A kindergarten has no marks, no homework and no sanctions. */
function nurseryRows(school: DemoSchool): SchoolRows[] {
  return [routineRows(school), nurseryLifeRows(school), nurseryServiceRows(school)];
}

function primaryRows(school: DemoSchool): SchoolRows[] {
  return [
    subjectRows(school),
    markRows(school),
    homeworkRows(school),
    primaryLifeRows(school),
    disciplineRows(school),
    primaryServiceRows(school),
  ];
}
