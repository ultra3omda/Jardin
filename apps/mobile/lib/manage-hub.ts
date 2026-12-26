import type { Href } from 'expo-router';

import type { IconName } from '@klasso/ui-mobile';
import type { TenantType, UserRole } from '@/lib/auth/types';

export const DOMAIN_ORDER = [
  'scolarite',
  'pedagogie',
  'vieEcole',
  'finance',
  'rh',
  'communication',
  'parametres',
] as const;

export type ManageDomain = (typeof DOMAIN_ORDER)[number];

/** The screens of the folder `manage`. Their names and descriptions are the texts `manage.entries.<name>`. */
export const MANAGE_PAGES = [
  'directory',
  'classes',
  'subjects',
  'observations',
  'canteen',
  'activities',
  'discipline',
  'transport',
  'health',
  'security',
  'finance',
  'caisse',
  'unpaid',
  'hr',
  'my-file',
  'appointments',
  'announcements',
  'settings',
  'imports',
] as const;

export type ManagePage = (typeof MANAGE_PAGES)[number];

/** Screens of other folders, which are tools for those who have no tab for them. */
const OTHER_SCREENS = {
  students: '/(app)/students',
  rollCall: '/(app)/classes',
  marks: '/(app)/pedagogy',
  journal: '/(app)/life',
  calendar: '/(app)/parent/calendar',
} as const satisfies Record<string, Href>;

export type Tool = ManagePage | keyof typeof OTHER_SCREENS;

interface ToolEntry {
  /** What the tool means: a line icon, without a colour of its own (pages/accueil-direction.md). */
  icon: IconName;
  domain: ManageDomain;
  /** Those the API answers on this screen. The others are told that it is not for them. */
  roles: UserRole[];
  /** Open to them, and left out of their tools on purpose. */
  leftOutFor?: UserRole[];
  /** When only some schools have a use for it. */
  schools?: TenantType[];
}

const DIRECTION: UserRole[] = ['SCHOOL_ADMIN'];
const OFFICE: UserRole[] = ['SCHOOL_ADMIN', 'STAFF'];
const CLASSROOM: UserRole[] = ['SCHOOL_ADMIN', 'TEACHER'];
const TEAM: UserRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF'];
const EMPLOYEES: UserRole[] = ['TEACHER', 'STAFF'];
const HAS_PUPILS_MARKED: TenantType[] = ['PRIMARY_SCHOOL', 'MIXED'];

/** Every tool, in the order of the hub. */
export const MANAGE_ENTRIES: Record<Tool, ToolEntry> = {
  directory: { icon: 'users', domain: 'scolarite', roles: DIRECTION },
  // The direction has a tab for them.
  students: { icon: 'smile', domain: 'scolarite', roles: EMPLOYEES },
  classes: { icon: 'school', domain: 'scolarite', roles: DIRECTION },
  subjects: {
    icon: 'book',
    domain: 'scolarite',
    roles: DIRECTION,
    schools: HAS_PUPILS_MARKED,
  },
  // Nobody has a tab for them.
  marks: {
    icon: 'award',
    domain: 'pedagogie',
    roles: CLASSROOM,
    schools: HAS_PUPILS_MARKED,
  },
  // The teachers have a tab for it.
  journal: { icon: 'journal', domain: 'pedagogie', roles: DIRECTION },
  observations: { icon: 'eye', domain: 'pedagogie', roles: CLASSROOM },
  // The teachers have a tab for it.
  rollCall: { icon: 'checklist', domain: 'vieEcole', roles: OFFICE },
  canteen: { icon: 'meal', domain: 'vieEcole', roles: OFFICE },
  activities: {
    icon: 'palette',
    domain: 'vieEcole',
    roles: CLASSROOM,
  },
  discipline: {
    icon: 'alert',
    domain: 'vieEcole',
    roles: CLASSROOM,
    schools: HAS_PUPILS_MARKED,
  },
  transport: { icon: 'bus', domain: 'vieEcole', roles: OFFICE },
  health: { icon: 'health', domain: 'vieEcole', roles: OFFICE },
  security: {
    icon: 'shield',
    domain: 'vieEcole',
    roles: OFFICE,
  },
  finance: { icon: 'card', domain: 'finance', roles: DIRECTION },
  caisse: {
    icon: 'cash',
    domain: 'finance',
    roles: OFFICE,
    // Each school has to say whether its staff may see the till: nothing asks it yet.
    leftOutFor: ['STAFF'],
  },
  unpaid: { icon: 'alert-circle', domain: 'finance', roles: DIRECTION },
  hr: { icon: 'briefcase', domain: 'rh', roles: DIRECTION },
  // The direction finds its own leave among those of the staff.
  'my-file': { icon: 'briefcase', domain: 'rh', roles: EMPLOYEES },
  appointments: {
    icon: 'calendar',
    domain: 'communication',
    roles: TEAM,
  },
  calendar: {
    icon: 'calendar-day',
    domain: 'communication',
    roles: TEAM,
  },
  announcements: {
    icon: 'megaphone',
    domain: 'communication',
    roles: TEAM,
    // It offers to delete the announcements of the others, which the API refuses to them.
    leftOutFor: ['TEACHER', 'STAFF'],
  },
  settings: { icon: 'settings', domain: 'parametres', roles: DIRECTION },
  imports: { icon: 'upload', domain: 'parametres', roles: OFFICE },
};

/** Every tool, in the order of the hub. */
export const TOOLS = Object.keys(MANAGE_ENTRIES) as Tool[];

export function isManagePage(name: string): name is ManagePage {
  return MANAGE_PAGES.some((page) => page === name);
}

export function hrefOf(tool: Tool): string {
  return isManagePage(tool) ? `/(app)/manage/${tool}` : OTHER_SCREENS[tool];
}
