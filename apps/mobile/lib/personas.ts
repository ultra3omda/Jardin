import type { DemoPersona } from './api/demo-login';

/** École primaire (tenant `demo-ecole`); labels are in `auth.demo.*`. */
const PRIMARY_DEMO_PERSONAS: readonly DemoPersona[] = [
  'admin-primary',
  'teacher-primary',
  'parent-primary',
  'staff',
];

/** Jardin d'enfants (tenant `demo-maternelle`). */
const KINDERGARTEN_DEMO_PERSONAS: readonly DemoPersona[] = [
  'admin-kindergarten',
  'teacher-kindergarten',
  'parent-kindergarten',
  'staff-kindergarten',
];

/**
 * Pick the demo personas that match the chosen establishment so the kindergarten
 * flow never shows school-only roles (and vice-versa). The kindergarten demo
 * tenant uses the `demo-maternelle` slug; everything else falls back to the
 * primary-school set.
 */
export function getDemoPersonas(tenantSlug: string | null | undefined): readonly DemoPersona[] {
  return tenantSlug === 'demo-maternelle' ? KINDERGARTEN_DEMO_PERSONAS : PRIMARY_DEMO_PERSONAS;
}
