import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';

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

/** The pages of the hub. Their names and descriptions are the texts `manage.entries.<name>`. */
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
  'appointments',
  'announcements',
  'settings',
  'imports',
] as const;

export type ManagePage = (typeof MANAGE_PAGES)[number];

interface ManageEntry {
  icon: IoniconName;
  color: string;
  domain: ManageDomain;
}

export const MANAGE_ENTRIES: Record<ManagePage, ManageEntry> = {
  directory: { icon: 'people-outline', color: '#3b82f6', domain: 'scolarite' },
  classes: { icon: 'school-outline', color: '#22c55e', domain: 'scolarite' },
  subjects: { icon: 'book-outline', color: '#a78bfa', domain: 'scolarite' },
  observations: { icon: 'eye-outline', color: '#671bf0', domain: 'pedagogie' },
  canteen: { icon: 'restaurant-outline', color: '#f59e0b', domain: 'vieEcole' },
  activities: { icon: 'color-palette-outline', color: '#ec4899', domain: 'vieEcole' },
  discipline: { icon: 'warning-outline', color: '#ef4444', domain: 'vieEcole' },
  transport: { icon: 'bus-outline', color: '#f97316', domain: 'vieEcole' },
  health: { icon: 'medkit-outline', color: '#ef4444', domain: 'vieEcole' },
  security: { icon: 'shield-checkmark-outline', color: '#0ea5e9', domain: 'vieEcole' },
  finance: { icon: 'card-outline', color: '#14b8a6', domain: 'finance' },
  caisse: { icon: 'cash-outline', color: '#02a896', domain: 'finance' },
  unpaid: { icon: 'alert-circle-outline', color: '#ef4444', domain: 'finance' },
  hr: { icon: 'briefcase-outline', color: '#7c3aed', domain: 'rh' },
  appointments: { icon: 'calendar-outline', color: '#02a896', domain: 'communication' },
  announcements: { icon: 'megaphone-outline', color: '#0ea5e9', domain: 'communication' },
  settings: { icon: 'settings-outline', color: '#64748b', domain: 'parametres' },
  imports: { icon: 'cloud-upload-outline', color: '#0284c7', domain: 'parametres' },
};

export function hrefOf(page: ManagePage): Href {
  return `/(app)/manage/${page}`;
}

/** The pages of each domain, in the order of the hub. */
export const MANAGE_GROUPS: { domain: ManageDomain; pages: ManagePage[] }[] = DOMAIN_ORDER.map(
  (domain) => ({
    domain,
    pages: MANAGE_PAGES.filter((page) => MANAGE_ENTRIES[page].domain === domain),
  }),
);
