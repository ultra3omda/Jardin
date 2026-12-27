import type { Analytics, Overview } from '@/lib/api/admin-analytics';

/** What the platform counts, without the demonstration schools. */
export const FIGURES: Overview = {
  tenants: 3,
  users: 1412,
  students: 640,
  pendingDemoRequests: 5,
  activeSubscriptions: 2,
  mrr: 89.833,
  arr: 1077.996,
  currency: 'TND',
};

export const SPREAD: Analytics = {
  tenantGrowth: [
    { month: '2026-03', newTenants: 1, cumulativeTenants: 1 },
    { month: '2026-04', newTenants: 2, cumulativeTenants: 3 },
  ],
  tenantsByType: [
    { label: 'PRIMARY_SCHOOL', count: 1 },
    { label: 'KINDERGARTEN', count: 1 },
    { label: 'MIXED', count: 1 },
  ],
  tenantsByLocale: [
    { label: 'fr', count: 2 },
    { label: 'ar', count: 1 },
  ],
  usersByRole: [
    { label: 'PARENT', count: 1200 },
    { label: 'TEACHER', count: 180 },
    { label: 'STAFF', count: 28 },
    { label: 'SCHOOL_ADMIN', count: 4 },
  ],
};

/** The figures of a band (`FigureBand`), each under its name: the cells are its list items. */
export function figuresOf(cells: HTMLElement[]): Record<string, string> {
  return Object.fromEntries(
    cells.map((cell) => {
      const [name = '', value = ''] = Array.from(
        cell.firstElementChild?.children ?? [],
        (part) => part.textContent ?? '',
      );
      return [name, value.replace(/\s/g, ' ')];
    }),
  );
}
