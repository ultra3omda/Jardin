import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  Bus,
  Calendar,
  Camera,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  Mail,
  Megaphone,
  PlusCircle,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Users,
  Utensils,
} from 'lucide-react';

import type { TenantType, UserRole } from '@/lib/auth/types';
import type { FigureId } from './figures';

export type KpiVariant = 'blue' | 'green' | 'orange' | 'amber' | 'pink' | 'purple';

export interface KpiConfig {
  figure: FigureId;
  label: string;
  variant: KpiVariant;
  icon: LucideIcon;
  /** The page that lists what the card counts. */
  href?: string;
}

export interface ActionConfig {
  label: string;
  href: string;
  icon: LucideIcon;
}

/** What is told under the figures. The announcements stand next to it, for everyone. */
export type PanelId = 'absences' | 'grades' | 'journal' | 'incidents';

export interface DashboardConfig {
  kpis: KpiConfig[];
  actions: ActionConfig[];
  panels: PanelId[];
}

/** The invoices narrowed to those that are late, by the name that the API gives to this state. */
export const LATE_INVOICES = '/billing?status=OVERDUE';

const JOURNAL: ActionConfig = { label: 'Journal du jour', href: '/journal', icon: BookOpen };
const MESSAGES: ActionConfig = { label: 'Messages', href: '/messages', icon: Mail };
const REGISTER: ActionConfig = { label: 'Faire l’appel', href: '/absences', icon: ClipboardList };
const ACTIVITIES: ActionConfig = { label: 'Activités', href: '/activities', icon: Sparkles };
const ANNOUNCE: ActionConfig = {
  label: 'Créer une annonce',
  href: '/announcements',
  icon: Megaphone,
};
const INVOICES: ActionConfig = { label: 'Mes factures', href: '/payments', icon: CreditCard };
const REPORT_CARDS: ActionConfig = { label: 'Bulletins', href: '/bulletins', icon: FileText };

const PHOTOS: KpiConfig = {
  figure: 'photos',
  label: 'Photos du jour',
  variant: 'amber',
  icon: Camera,
  href: '/journal',
};
const CHILDREN_PRESENT: KpiConfig = {
  figure: 'present',
  label: 'Enfants présents',
  variant: 'green',
  icon: ClipboardList,
  href: '/absences',
};

const DIRECTION_OF_A_PRIMARY: DashboardConfig = {
  kpis: [
    { figure: 'pupils', label: 'Élèves', variant: 'blue', icon: Users, href: '/students' },
    {
      figure: 'attendance',
      label: 'Présence aujourd’hui',
      variant: 'green',
      icon: ClipboardList,
      href: '/absences',
    },
    {
      figure: 'overdueInvoices',
      label: 'Factures en retard',
      variant: 'orange',
      icon: CreditCard,
      href: LATE_INVOICES,
    },
    {
      figure: 'average',
      label: 'Moyenne générale',
      variant: 'amber',
      icon: GraduationCap,
      href: '/notes',
    },
  ],
  actions: [
    REGISTER,
    { label: 'Voir les paiements', href: '/payments', icon: CreditCard },
    { label: 'Ajouter un élève', href: '/students/new', icon: PlusCircle },
    ANNOUNCE,
  ],
  panels: ['absences', 'grades'],
};

const DIRECTION_OF_A_NURSERY: DashboardConfig = {
  kpis: [
    { figure: 'pupils', label: 'Enfants', variant: 'pink', icon: Users, href: '/students' },
    CHILDREN_PRESENT,
    {
      figure: 'journal',
      label: 'Journaux remplis',
      variant: 'blue',
      icon: BookOpen,
      href: '/journal',
    },
    PHOTOS,
  ],
  actions: [JOURNAL, ACTIVITIES, REGISTER, ANNOUNCE],
  panels: ['journal', 'absences'],
};

const TEACHER_OF_A_PRIMARY: DashboardConfig = {
  kpis: [
    { figure: 'pupils', label: 'Mes élèves', variant: 'blue', icon: Users, href: '/students' },
    {
      figure: 'testsToGrade',
      label: 'Évaluations à noter',
      variant: 'orange',
      icon: BookOpen,
      href: '/evaluations',
    },
    {
      figure: 'lessons',
      label: 'Cours aujourd’hui',
      variant: 'green',
      icon: Calendar,
      href: '/schedule',
    },
  ],
  actions: [
    { label: 'Évaluations', href: '/evaluations', icon: PlusCircle },
    REGISTER,
    MESSAGES,
    REPORT_CARDS,
  ],
  panels: ['grades'],
};

const EDUCATOR: DashboardConfig = {
  kpis: [
    { figure: 'pupils', label: 'Mes enfants', variant: 'pink', icon: Users, href: '/students' },
    CHILDREN_PRESENT,
    PHOTOS,
  ],
  actions: [JOURNAL, ACTIVITIES, REGISTER, MESSAGES],
  panels: ['journal'],
};

const PARENT_OF_A_PUPIL: DashboardConfig = {
  kpis: [
    { figure: 'children', label: 'Mes enfants', variant: 'pink', icon: Users },
    {
      figure: 'newGrades',
      label: 'Nouvelles notes',
      variant: 'amber',
      icon: BookOpen,
      href: '/notes',
    },
    {
      figure: 'amountDue',
      label: 'Reste à payer',
      variant: 'orange',
      icon: CreditCard,
      href: '/payments',
    },
  ],
  actions: [
    REPORT_CARDS,
    INVOICES,
    MESSAGES,
    { label: 'Emploi du temps', href: '/schedule', icon: Calendar },
  ],
  panels: ['grades'],
};

const PARENT_OF_A_NURSERY: DashboardConfig = {
  kpis: [
    {
      figure: 'childAttendance',
      label: 'Présence',
      variant: 'green',
      icon: ClipboardList,
      href: '/absences',
    },
    PHOTOS,
    {
      figure: 'activities',
      label: 'Activités du jour',
      variant: 'pink',
      icon: Sparkles,
      href: '/activities',
    },
  ],
  actions: [JOURNAL, ACTIVITIES, MESSAGES, INVOICES],
  panels: ['journal'],
};

const STAFF: DashboardConfig = {
  kpis: [
    {
      figure: 'meals',
      label: 'Repas réservés',
      variant: 'blue',
      icon: Utensils,
      href: '/canteen/reservations',
    },
    { figure: 'buses', label: 'Lignes de bus', variant: 'orange', icon: Bus, href: '/transport' },
    {
      figure: 'infirmary',
      label: 'Passages à l’infirmerie',
      variant: 'green',
      icon: Stethoscope,
      href: '/health',
    },
  ],
  actions: [
    { label: 'Cantine', href: '/canteen', icon: Utensils },
    { label: 'Transport', href: '/transport', icon: Bus },
    { label: 'Santé', href: '/health', icon: Stethoscope },
    { label: 'Signaler un incident', href: '/security', icon: ShieldAlert },
  ],
  panels: ['incidents'],
};

/** The first screen of a role in a school. `null` for the people of the platform: it has none. */
export function dashboardOf(role: UserRole, type: TenantType | null): DashboardConfig | null {
  const dashboard = ofRole(role, type === 'KINDERGARTEN');
  if (!dashboard || type !== 'MIXED' || role === 'STAFF') return dashboard;
  // A mixed school reads the figures of a primary school, and has the journal of a nursery.
  return { ...dashboard, actions: [...dashboard.actions, JOURNAL] };
}

function ofRole(role: UserRole, isNursery: boolean): DashboardConfig | null {
  switch (role) {
    case 'SCHOOL_ADMIN':
      return isNursery ? DIRECTION_OF_A_NURSERY : DIRECTION_OF_A_PRIMARY;
    case 'TEACHER':
      return isNursery ? EDUCATOR : TEACHER_OF_A_PRIMARY;
    case 'PARENT':
      return isNursery ? PARENT_OF_A_NURSERY : PARENT_OF_A_PUPIL;
    case 'STAFF':
      return STAFF;
    default:
      return null;
  }
}
