/** Everything a demo school holds on a given day, as rows ready to be written. */
import { TenantType, type SubscriptionPlan } from '@prisma/client';

import { DEMO_TENANT_MAP } from '../../src/demo-login/demo-login.tenants';
import type { DemoSchool, SchoolPlan } from './demo-school';
import { NURSERY_FEES } from './nursery/nursery-fees';
import { nurseryLifeRows } from './nursery/nursery-life';
import { NURSERY_PLAN } from './nursery/nursery-plan';
import { nurseryServiceRows } from './nursery/nursery-services';
import { routineRows } from './nursery/routine';
import { disciplineRows } from './primary/discipline';
import { homeworkRows } from './primary/homework';
import { markRows } from './primary/marks';
import { PRIMARY_FEES } from './primary/primary-fees';
import { primaryLifeRows } from './primary/primary-life';
import { PRIMARY_PLAN } from './primary/primary-plan';
import { primaryServiceRows } from './primary/primary-services';
import { subjectRows } from './primary/subjects';
import { mergeRows, type SchoolRows } from './school-rows';
import { feeRows } from './shared/fees';
import { peopleRows } from './shared/people';
import { registerRows } from './shared/presence';
import { subscriptionRows } from './shared/subscription';
import { tillRows } from './shared/till';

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
    ...(isNursery(school) ? nurseryRows(school) : primaryRows(school)),
    moneyRows(school),
    subscriptionRows(school, settings.plan),
  );
}

const isNursery = ({ plan }: DemoSchool): boolean => plan.type === TenantType.KINDERGARTEN;

function moneyRows(school: DemoSchool): SchoolRows {
  const bills = feeRows(school, isNursery(school) ? NURSERY_FEES : PRIMARY_FEES);
  return mergeRows(bills, tillRows(school, bills.Payment ?? []));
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
