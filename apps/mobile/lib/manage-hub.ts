import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';

import type { TenantType, UserRole } from '@/lib/auth/types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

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
  icon: IoniconName;
  color: string;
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
  directory: { icon: 'people-outline', color: '#3b82f6', domain: 'scolarite', roles: DIRECTION },
  // The direction has a tab for them.
  students: { icon: 'happy-outline', color: '#f97316', domain: 'scolarite', roles: EMPLOYEES },
  classes: { icon: 'school-outline', color: '#22c55e', domain: 'scolarite', roles: DIRECTION },
  subjects: {
    icon: 'book-outline',
    color: '#a78bfa',
    domain: 'scolarite',
    roles: DIRECTION,
    schools: HAS_PUPILS_MARKED,
  },
  // The direction has a tab for them.
  marks: {
    icon: 'ribbon-outline',
    color: '#22c55e',
    domain: 'pedagogie',
    roles: ['TEACHER'],
    schools: HAS_PUPILS_MARKED,
  },
  // The teachers have a tab for it.
  journal: { icon: 'reader-outline', color: '#f59e0b', domain: 'pedagogie', roles: DIRECTION },
  observations: { icon: 'eye-outline', color: '#671bf0', domain: 'pedagogie', roles: CLASSROOM },
  // The direction and the teachers have a tab for it.
  rollCall: { icon: 'checkbox-outline', color: '#22c55e', domain: 'vieEcole', roles: ['STAFF'] },
  canteen: { icon: 'restaurant-outline', color: '#f59e0b', domain: 'vieEcole', roles: OFFICE },
  activities: {
    icon: 'color-palette-outline',
    color: '#ec4899',
    domain: 'vieEcole',
    roles: CLASSROOM,
  },
  discipline: {
    icon: 'warning-outline',
    color: '#ef4444',
    domain: 'vieEcole',
    roles: CLASSROOM,
    schools: HAS_PUPILS_MARKED,
  },
  transport: { icon: 'bus-outline', color: '#f97316', domain: 'vieEcole', roles: OFFICE },
  health: { icon: 'medkit-outline', color: '#ef4444', domain: 'vieEcole', roles: OFFICE },
  security: {
    icon: 'shield-checkmark-outline',
    color: '#0ea5e9',
    domain: 'vieEcole',
    roles: OFFICE,
  },
  finance: { icon: 'card-outline', color: '#14b8a6', domain: 'finance', roles: DIRECTION },
  caisse: {
    icon: 'cash-outline',
    color: '#02a896',
    domain: 'finance',
    roles: OFFICE,
    // Each school has to say whether its staff may see the till: nothing asks it yet.
    leftOutFor: ['STAFF'],
  },
  unpaid: { icon: 'alert-circle-outline', color: '#ef4444', domain: 'finance', roles: DIRECTION },
  hr: { icon: 'briefcase-outline', color: '#7c3aed', domain: 'rh', roles: DIRECTION },
  // The direction finds its own leave among those of the staff.
  'my-file': { icon: 'briefcase-outline', color: '#7c3aed', domain: 'rh', roles: EMPLOYEES },
  appointments: {
    icon: 'calendar-outline',
    color: '#02a896',
    domain: 'communication',
    roles: TEAM,
  },
  calendar: {
    icon: 'calendar-number-outline',
    color: '#671bf0',
    domain: 'communication',
    roles: TEAM,
  },
  announcements: {
    icon: 'megaphone-outline',
    color: '#0ea5e9',
    domain: 'communication',
    roles: TEAM,
    // It offers to delete the announcements of the others, which the API refuses to them.
    leftOutFor: ['TEACHER', 'STAFF'],
  },
  settings: { icon: 'settings-outline', color: '#64748b', domain: 'parametres', roles: DIRECTION },
  imports: { icon: 'cloud-upload-outline', color: '#0284c7', domain: 'parametres', roles: OFFICE },
};

/** Every tool, in the order of the hub. */
export const TOOLS = Object.keys(MANAGE_ENTRIES) as Tool[];

export function isManagePage(name: string): name is ManagePage {
  return MANAGE_PAGES.some((page) => page === name);
}

export function hrefOf(tool: Tool): string {
  return isManagePage(tool) ? `/(app)/manage/${tool}` : OTHER_SCREENS[tool];
}
