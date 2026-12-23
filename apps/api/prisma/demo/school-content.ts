/** Everything a demo school holds on a given day, as rows ready to be written. */
import { TenantType, type SubscriptionPlan } from '@prisma/client';

import { DEMO_TENANT_MAP } from '../../src/demo-login/demo-login.tenants';
import type { DemoSchool, SchoolPlan } from './demo-school';
import { NURSERY_PLAN } from './nursery/nursery-plan';
import { PRIMARY_PLAN } from './primary/primary-plan';
import { mergeRows, type SchoolRows } from './school-rows';
import { peopleRows } from './shared/people';

export interface ContentSettings {
  /** What Klasso sells to the school. */
  plan: Pick<SubscriptionPlan, 'id' | 'price'>;
  /** The one of every account of the demo; nobody needs it to open the demo. */
  passwordHash: string;
}

export const planOf = (slug: DemoSchool['slug']): SchoolPlan =>
  DEMO_TENANT_MAP[slug].type === TenantType.KINDERGARTEN ? NURSERY_PLAN : PRIMARY_PLAN;

export function schoolRows(school: DemoSchool, settings: ContentSettings): SchoolRows {
  return mergeRows(peopleRows(school, settings.passwordHash));
}
