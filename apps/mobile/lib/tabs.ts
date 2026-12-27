import type { IconName } from '@klasso/ui-mobile';

import type { TenantType, UserRole } from '@/lib/auth/types';
import type fr from '@/lib/i18n/locales/fr';

export interface MobileTab {
  /** Route name relative to `app/(app)/` — must match a .tsx file. */
  name: string;
  /** Where its name is, among the texts of the app. */
  label: `shell.tabs.${keyof (typeof fr)['shell']['tabs']}`;
  /** What it means: the one table of the design system draws it. */
  icon: IconName;
}

/** No bar holds more: at 360 px, five labels of 12 px still read (pages/navigation.md). */
export const MOST_TABS = 5;

const T = {
  dashboard: { name: 'dashboard', label: 'shell.tabs.dashboard', icon: 'home' },
  students: { name: 'students', label: 'shell.tabs.students', icon: 'users' },
  child: { name: 'students', label: 'shell.tabs.child', icon: 'smile' },
  classes: { name: 'classes', label: 'shell.tabs.classes', icon: 'school' },
  pedagogy: { name: 'pedagogy', label: 'shell.tabs.pedagogy', icon: 'book' },
  // The day of the children and of the classes: the journal, the activities, the canteen.
  journal: { name: 'life', label: 'shell.tabs.journal', icon: 'journal' },
  messages: { name: 'messages', label: 'shell.tabs.messages', icon: 'message' },
  // COMMERCIAL — pipeline des établissements signés (rôle plateforme, sans tenant).
  commercial: { name: 'commercial', label: 'shell.tabs.commercial', icon: 'building' },
  notifications: { name: 'notifications', label: 'shell.tabs.notifications', icon: 'bell' },
  profile: { name: 'profile', label: 'shell.tabs.profile', icon: 'user' },
  // « Plus »: the tools of the team, and what its bar has no room for.
  more: { name: 'manage', label: 'shell.tabs.more', icon: 'grid' },
} satisfies Record<string, MobileTab>;

interface Menu {
  /** What the bar at the bottom shows, five at most. */
  bar: MobileTab[];
  /** The sections that the bar has no room for: found under « Plus », or among the shortcuts. */
  beyond: MobileTab[];
}

const MENUS: Record<UserRole, Menu> = {
  // SCHOOL_ADMIN needs messaging too (talk to teachers / parents).
  SCHOOL_ADMIN: {
    bar: [T.dashboard, T.students, T.messages, T.notifications, T.more],
    beyond: [T.classes, T.pedagogy, T.profile],
  },
  TEACHER: {
    bar: [T.dashboard, T.classes, T.journal, T.messages, T.more],
    beyond: [T.notifications, T.profile],
  },
  PARENT: {
    bar: [T.dashboard, T.journal, T.messages, T.notifications, T.profile],
    beyond: [T.child],
  },
  // STAFF has a tenant → can use messaging + notifications. Their tools open from the first screen.
  STAFF: { bar: [T.dashboard, T.messages, T.notifications, T.profile], beyond: [] },
  // SUPER_ADMIN has NO tenant → tenant-scoped features (messaging) would 403.
  // Keep a minimal, safe set.
  SUPER_ADMIN: { bar: [T.dashboard, T.notifications, T.profile], beyond: [] },
  // COMMERCIAL has NO tenant → only platform-level features (org pipeline).
  // Tenant-scoped tabs (students, messaging…) would 403, so they are excluded.
  COMMERCIAL: { bar: [T.dashboard, T.commercial, T.notifications, T.profile], beyond: [] },
};

const menuOf = (role: UserRole): Menu => MENUS[role] ?? MENUS.STAFF;

/**
 * The bottom tab bar of the connected user, from their role at runtime. One binary serves all
 * personas; tabs always match the JWT role. The words follow the school (`nursery.json`).
 */
export function getTabsForRole(role: UserRole): MobileTab[] {
  return menuOf(role).bar;
}

/**
 * What a role has and its bar does not show. A school that is only a nursery has no marks: its
 * journal takes their place.
 */
export function beyondTheBar(role: UserRole, school?: TenantType): MobileTab[] {
  const { beyond } = menuOf(role);
  if (school !== 'KINDERGARTEN') return beyond;
  return beyond.map((tab) => (tab === T.pedagogy ? T.journal : tab));
}

/** Every section of a role, in its bar or beyond: where a link may lead once signed in. */
export function sectionsOf(role: UserRole): string[] {
  const { bar, beyond } = menuOf(role);
  return [...bar, ...beyond].filter((tab) => tab !== T.more).map(({ name }) => name);
}

/** Whether the bar of a role leads to a section; the others reach it from « Plus » or a shortcut. */
export function hasTabFor(role: UserRole, section: string): boolean {
  return getTabsForRole(role).some(({ name }) => name === section);
}

/**
 * Every screen that can appear as a tab for SOME role. The layout registers all
 * of them and hides the ones not in the current role's set (href:null), so the
 * tab bar never shows stray routes.
 */
export const ALL_TAB_NAMES = [
  'dashboard',
  'students',
  'classes',
  'pedagogy',
  'life',
  'messages',
  'commercial',
  'notifications',
  'profile',
] as const;

/**
 * Detail routes that must NEVER appear as tabs. `students` now owns its own
 * Stack ([id] lives inside it), so only the bulletin detail needs hiding here.
 * `manage` is the tab « Plus » of the direction and of the teachers.
 */
export const NON_TAB_ROUTES = ['bulletin', 'manage', 'parent'] as const;
