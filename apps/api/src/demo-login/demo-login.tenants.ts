import { TenantType, UserRole } from '@prisma/client';
import type { TenantBrand } from '@ecole-saas/shared';

import type { DemoPersona } from './dto/demo-login.dto';

/**
 * The schools of the public demo. This list is closed: the seed and the nightly
 * reset delete what these schools hold, and refuse any other one.
 */
export const DEMO_SCHOOL_SLUGS = ['demo-ecole', 'demo-maternelle'] as const;
export type DemoSchoolSlug = (typeof DEMO_SCHOOL_SLUGS)[number];

/** What each demo school is, for the seed and for the one-click sign-in that repairs it. */
export const DEMO_TENANT_MAP: Record<DemoSchoolSlug, { name: string; type: TenantType }> = {
  'demo-ecole': { name: 'Démo École Pilote', type: TenantType.PRIMARY_SCHOOL },
  'demo-maternelle': { name: 'Démo Jardin Les Pétales', type: TenantType.KINDERGARTEN },
};

/**
 * Distinct white-label brand per demo tenant, so prospects SEE the
 * per-establishment theming (colors + logo) instead of two identical demos.
 * Logos are tiny PNGs served from the web app's public folder — via the
 * canonical klasso.tn domain: the ecole-saas.vercel.app alias does NOT serve
 * public/ assets (returns 404, verified — hero.svg 404s there too).
 * Applied by both `prisma/seed.ts` and the self-healing demo-login upsert;
 * the per-login brand re-sync propagates any change here automatically.
 */
export const DEMO_TENANT_BRANDS: Record<string, Partial<TenantBrand>> = {
  'demo-ecole': {
    primaryColor: '#02a896', // zellige teal
    primaryHover: '#048275',
    secondaryColor: '#048275',
    emailHeaderColor: '#02a896',
    logoUrl: 'https://klasso.tn/demo/logo-ecole.png',
  },
  'demo-maternelle': {
    primaryColor: '#7a30ff', // playful grape
    primaryHover: '#671bf0',
    secondaryColor: '#5012c4',
    emailHeaderColor: '#7a30ff',
    logoUrl: 'https://klasso.tn/demo/logo-maternelle.png',
  },
};

/** Who each demo account is: the seed and the one-click sign-in give it the same name. */
export const DEMO_USER_NAMES: Record<string, { firstName: string; lastName: string }> = {
  'admin@demo-ecole.klasso.tn': { firstName: 'Hatem', lastName: 'Bouzid' },
  'prof@demo-ecole.klasso.tn': { firstName: 'Sami', lastName: 'Hadj' },
  'parent@demo-ecole.klasso.tn': { firstName: 'Salma', lastName: 'Ben Ali' },
  'staff@demo-ecole.klasso.tn': { firstName: 'Omar', lastName: 'Mansour' },
  'admin@demo-maternelle.klasso.tn': { firstName: 'Yasmine', lastName: 'Trabelsi' },
  'anim@demo-maternelle.klasso.tn': { firstName: 'Leila', lastName: 'Marzouki' },
  'parent@demo-maternelle.klasso.tn': { firstName: 'Fatma', lastName: 'Zouari' },
  'staff@demo-maternelle.klasso.tn': { firstName: 'Nour', lastName: 'Hamdi' },
};

/** The role each button of the demo opens. */
export const DEMO_ROLE_MAP: Record<DemoPersona, UserRole> = {
  'admin-primary': UserRole.SCHOOL_ADMIN,
  'admin-kindergarten': UserRole.SCHOOL_ADMIN,
  'teacher-primary': UserRole.TEACHER,
  'teacher-kindergarten': UserRole.TEACHER,
  'parent-primary': UserRole.PARENT,
  'parent-kindergarten': UserRole.PARENT,
  staff: UserRole.STAFF,
  'staff-kindergarten': UserRole.STAFF,
};
