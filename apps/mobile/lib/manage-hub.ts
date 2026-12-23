import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

import type { TenantType, UserRole } from '@/lib/auth/types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type ManageDomain =
  | 'scolarite'
  | 'pedagogie'
  | 'vieEcole'
  | 'finance'
  | 'rh'
  | 'communication'
  | 'parametres';

export interface ManageEntry {
  route: string;
  title: string;
  subtitle: string;
  icon: IoniconName;
  color: string;
  domain: ManageDomain;
  /** Those the API answers on this screen. The others are told that it is not for them. */
  roles: UserRole[];
  /** Open to them, and left out of their tools on purpose. */
  leftOutFor?: UserRole[];
  /** When only some schools have a use for it. */
  schools?: TenantType[];
  /** How it is called in a school that is only a nursery. */
  nursery?: { title?: string; subtitle?: string };
}

const DIRECTION: UserRole[] = ['SCHOOL_ADMIN'];
const OFFICE: UserRole[] = ['SCHOOL_ADMIN', 'STAFF'];
const CLASSROOM: UserRole[] = ['SCHOOL_ADMIN', 'TEACHER'];
const TEAM: UserRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF'];
const EMPLOYEES: UserRole[] = ['TEACHER', 'STAFF'];
const HAS_PUPILS_MARKED: TenantType[] = ['PRIMARY_SCHOOL', 'MIXED'];

export const DOMAIN_ORDER: ManageDomain[] = [
  'scolarite',
  'pedagogie',
  'vieEcole',
  'finance',
  'rh',
  'communication',
  'parametres',
];

export const DOMAIN_LABELS: Record<ManageDomain, string> = {
  scolarite: 'Scolarité',
  pedagogie: 'Pédagogie',
  vieEcole: 'Vie école',
  finance: 'Finance',
  rh: 'RH',
  communication: 'Communication',
  parametres: 'Paramètres',
};

export const MANAGE_ENTRIES: ManageEntry[] = [
  {
    route: '/(app)/manage/directory',
    title: 'Annuaire',
    subtitle: 'Enseignants, parents, personnel',
    icon: 'people-outline',
    color: '#3b82f6',
    domain: 'scolarite',
    roles: DIRECTION,
    nursery: { subtitle: 'Éducateurs, parents, personnel' },
  },
  {
    route: '/(app)/students',
    title: 'Élèves',
    subtitle: 'Fiches des élèves',
    icon: 'happy-outline',
    color: '#f97316',
    domain: 'scolarite',
    // The direction has a tab for them.
    roles: ['TEACHER', 'STAFF'],
    nursery: { title: 'Enfants', subtitle: 'Fiches des enfants' },
  },
  {
    route: '/(app)/manage/classes',
    title: 'Classes',
    subtitle: 'Créer une classe, affecter un enseignant',
    icon: 'school-outline',
    color: '#22c55e',
    domain: 'scolarite',
    roles: DIRECTION,
    nursery: { title: 'Sections', subtitle: 'Créer une section, affecter un éducateur' },
  },
  {
    route: '/(app)/manage/subjects',
    title: 'Matières',
    subtitle: 'Référentiel des matières',
    icon: 'book-outline',
    color: '#a78bfa',
    domain: 'scolarite',
    roles: DIRECTION,
    schools: HAS_PUPILS_MARKED,
  },
  {
    route: '/(app)/pedagogy',
    title: 'Notes et devoirs',
    subtitle: 'Moyennes de vos classes, évaluations, devoirs',
    icon: 'ribbon-outline',
    color: '#22c55e',
    domain: 'pedagogie',
    // The direction has a tab for them.
    roles: ['TEACHER'],
    schools: HAS_PUPILS_MARKED,
  },
  {
    route: '/(app)/life',
    title: 'Journal',
    subtitle: 'Ce que l’équipe écrit chaque jour aux familles',
    icon: 'reader-outline',
    color: '#f59e0b',
    domain: 'pedagogie',
    // The teachers have a tab for it.
    roles: DIRECTION,
  },
  {
    route: '/(app)/manage/observations',
    title: 'Observations',
    subtitle: 'Saisie rapide du fil pédagogique',
    icon: 'eye-outline',
    color: '#671bf0',
    domain: 'pedagogie',
    roles: CLASSROOM,
  },
  {
    route: '/(app)/manage/canteen',
    title: 'Cantine',
    subtitle: 'Repas du jour, menus et régimes',
    icon: 'restaurant-outline',
    color: '#f59e0b',
    domain: 'vieEcole',
    roles: OFFICE,
  },
  {
    route: '/(app)/manage/activities',
    title: 'Activités',
    subtitle: 'Ateliers, sorties, éveil',
    icon: 'color-palette-outline',
    color: '#ec4899',
    domain: 'vieEcole',
    roles: CLASSROOM,
  },
  {
    route: '/(app)/manage/discipline',
    title: 'Discipline',
    subtitle: 'Incidents & sanctions',
    icon: 'warning-outline',
    color: '#ef4444',
    domain: 'vieEcole',
    roles: CLASSROOM,
    schools: HAS_PUPILS_MARKED,
  },
  {
    route: '/(app)/manage/transport',
    title: 'Transport',
    subtitle: 'Lignes de bus & chauffeurs',
    icon: 'bus-outline',
    color: '#f97316',
    domain: 'vieEcole',
    roles: OFFICE,
  },
  {
    route: '/(app)/manage/health',
    title: 'Santé',
    subtitle: 'Dossiers médicaux (RGPD)',
    icon: 'medkit-outline',
    color: '#ef4444',
    domain: 'vieEcole',
    roles: OFFICE,
  },
  {
    route: '/(app)/manage/security',
    title: 'Sécurité',
    subtitle: 'Incidents, visiteurs, exercices',
    icon: 'shield-checkmark-outline',
    color: '#0ea5e9',
    domain: 'vieEcole',
    roles: OFFICE,
  },
  {
    route: '/(app)/manage/finance',
    title: 'Finances',
    subtitle: 'Factures & paiements',
    icon: 'card-outline',
    color: '#14b8a6',
    domain: 'finance',
    roles: DIRECTION,
  },
  {
    route: '/(app)/manage/caisse',
    title: 'Caisse',
    subtitle: 'Caisse du jour & clôture',
    icon: 'cash-outline',
    color: '#02a896',
    domain: 'finance',
    roles: OFFICE,
    // Each school has to say whether its staff may see the till: nothing asks it yet.
    leftOutFor: ['STAFF'],
  },
  {
    route: '/(app)/manage/unpaid',
    title: 'Impayés',
    subtitle: 'Échéances non réglées & relances',
    icon: 'alert-circle-outline',
    color: '#ef4444',
    domain: 'finance',
    roles: DIRECTION,
  },
  {
    route: '/(app)/manage/hr',
    title: 'Dossier du personnel',
    subtitle: 'Contrats, congés, fiches de paie',
    icon: 'briefcase-outline',
    color: '#7c3aed',
    domain: 'rh',
    roles: DIRECTION,
  },
  {
    route: '/(app)/manage/my-file',
    title: 'Mon dossier',
    subtitle: 'Vos congés, vos fiches de paie, votre contrat',
    icon: 'briefcase-outline',
    color: '#7c3aed',
    domain: 'rh',
    // The direction finds its own leave among those of the staff.
    roles: EMPLOYEES,
  },
  {
    route: '/(app)/manage/appointments',
    title: 'Rendez-vous',
    subtitle: 'Demandes des parents, confirmation',
    icon: 'calendar-outline',
    color: '#02a896',
    domain: 'communication',
    roles: TEAM,
  },
  {
    route: '/(app)/parent/calendar',
    title: 'Calendrier',
    subtitle: 'Vacances, jours fériés, événements',
    icon: 'calendar-number-outline',
    color: '#671bf0',
    domain: 'communication',
    roles: TEAM,
  },
  {
    route: '/(app)/manage/announcements',
    title: 'Annonces',
    subtitle: 'Communiquer avec parents & équipe',
    icon: 'megaphone-outline',
    color: '#0ea5e9',
    domain: 'communication',
    roles: TEAM,
    // It offers to delete the announcements of the others, which the API refuses to them.
    leftOutFor: ['TEACHER', 'STAFF'],
  },
  {
    route: '/(app)/manage/settings',
    title: 'Réglages',
    subtitle: 'Logo et couleurs de votre école',
    icon: 'settings-outline',
    color: '#64748b',
    domain: 'parametres',
    roles: DIRECTION,
  },
  {
    route: '/(app)/manage/imports',
    title: 'Imports',
    subtitle: 'Importer des données (CSV/Excel)',
    icon: 'cloud-upload-outline',
    color: '#0284c7',
    domain: 'parametres',
    roles: OFFICE,
  },
];

export interface ManageGroup {
  domain: ManageDomain;
  label: string;
  entries: ManageEntry[];
}

/** Regroupe les entrées par domaine, dans l'ordre DOMAIN_ORDER, sans groupe vide. */
export function groupByDomain(entries: ManageEntry[]): ManageGroup[] {
  return DOMAIN_ORDER.map((domain) => ({
    domain,
    label: DOMAIN_LABELS[domain],
    entries: entries.filter((e) => e.domain === domain),
  })).filter((g) => g.entries.length > 0);
}
