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
import type { Messages } from 'next-intl';

import type { TenantType, UserRole } from '@/lib/auth/types';
import type { FigureId } from './figures';

export type KpiVariant = 'blue' | 'green' | 'orange' | 'amber' | 'pink' | 'purple';

export interface KpiConfig {
  /** What the card counts. Its name is in `home.figures`. */
  figure: FigureId;
  variant: KpiVariant;
  icon: LucideIcon;
  /** The page that lists what the card counts. */
  href?: string;
}

export interface ActionConfig {
  /** Its name is in `home.actions`. */
  label: keyof Messages['home']['actions'];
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

const JOURNAL: ActionConfig = { label: 'journal', href: '/journal', icon: BookOpen };
const MESSAGES: ActionConfig = { label: 'messages', href: '/messages', icon: Mail };
const REGISTER: ActionConfig = { label: 'rollCall', href: '/absences', icon: ClipboardList };
const ACTIVITIES: ActionConfig = { label: 'activities', href: '/activities', icon: Sparkles };
const ANNOUNCE: ActionConfig = { label: 'announce', href: '/announcements', icon: Megaphone };
const INVOICES: ActionConfig = { label: 'invoices', href: '/payments', icon: CreditCard };
const REPORT_CARDS: ActionConfig = { label: 'reportCards', href: '/bulletins', icon: FileText };

const PHOTOS: KpiConfig = { figure: 'photos', variant: 'amber', icon: Camera, href: '/journal' };
const CHILDREN_PRESENT: KpiConfig = {
  figure: 'present',
  variant: 'green',
  icon: ClipboardList,
  href: '/absences',
};

const DIRECTION_OF_A_PRIMARY: DashboardConfig = {
  kpis: [
    { figure: 'pupils', variant: 'blue', icon: Users, href: '/students' },
    { figure: 'attendance', variant: 'green', icon: ClipboardList, href: '/absences' },
    { figure: 'overdueInvoices', variant: 'orange', icon: CreditCard, href: LATE_INVOICES },
    { figure: 'average', variant: 'amber', icon: GraduationCap, href: '/notes' },
  ],
  actions: [
    REGISTER,
    { label: 'payments', href: '/payments', icon: CreditCard },
    { label: 'addPupil', href: '/students/new', icon: PlusCircle },
    ANNOUNCE,
  ],
  panels: ['absences', 'grades'],
};

const DIRECTION_OF_A_NURSERY: DashboardConfig = {
  kpis: [
    { figure: 'pupils', variant: 'pink', icon: Users, href: '/students' },
    CHILDREN_PRESENT,
    { figure: 'journal', variant: 'blue', icon: BookOpen, href: '/journal' },
    PHOTOS,
  ],
  actions: [JOURNAL, ACTIVITIES, REGISTER, ANNOUNCE],
  panels: ['journal', 'absences'],
};

const TEACHER_OF_A_PRIMARY: DashboardConfig = {
  kpis: [
    { figure: 'ownPupils', variant: 'blue', icon: Users, href: '/students' },
    { figure: 'testsToGrade', variant: 'orange', icon: BookOpen, href: '/evaluations' },
    { figure: 'lessons', variant: 'green', icon: Calendar, href: '/schedule' },
  ],
  actions: [
    { label: 'evaluations', href: '/evaluations', icon: PlusCircle },
    REGISTER,
    MESSAGES,
    REPORT_CARDS,
  ],
  panels: ['grades'],
};

const EDUCATOR: DashboardConfig = {
  kpis: [
    { figure: 'ownPupils', variant: 'pink', icon: Users, href: '/students' },
    CHILDREN_PRESENT,
    PHOTOS,
  ],
  actions: [JOURNAL, ACTIVITIES, REGISTER, MESSAGES],
  panels: ['journal'],
};

const PARENT_OF_A_PUPIL: DashboardConfig = {
  kpis: [
    { figure: 'children', variant: 'pink', icon: Users },
    { figure: 'newGrades', variant: 'amber', icon: BookOpen, href: '/notes' },
    { figure: 'amountDue', variant: 'orange', icon: CreditCard, href: '/payments' },
  ],
  actions: [
    REPORT_CARDS,
    INVOICES,
    MESSAGES,
    { label: 'schedule', href: '/schedule', icon: Calendar },
  ],
  panels: ['grades'],
};

const PARENT_OF_A_NURSERY: DashboardConfig = {
  kpis: [
    { figure: 'childAttendance', variant: 'green', icon: ClipboardList, href: '/absences' },
    PHOTOS,
    { figure: 'activities', variant: 'pink', icon: Sparkles, href: '/activities' },
  ],
  actions: [JOURNAL, ACTIVITIES, MESSAGES, INVOICES],
  panels: ['journal'],
};

const STAFF: DashboardConfig = {
  kpis: [
    { figure: 'meals', variant: 'blue', icon: Utensils, href: '/canteen/reservations' },
    { figure: 'buses', variant: 'orange', icon: Bus, href: '/transport' },
    { figure: 'infirmary', variant: 'green', icon: Stethoscope, href: '/health' },
  ],
  actions: [
    { label: 'canteen', href: '/canteen', icon: Utensils },
    { label: 'transport', href: '/transport', icon: Bus },
    { label: 'health', href: '/health', icon: Stethoscope },
    { label: 'reportIncident', href: '/security', icon: ShieldAlert },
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
