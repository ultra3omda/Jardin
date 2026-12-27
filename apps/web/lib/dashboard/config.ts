import type { Messages } from 'next-intl';

import type { PictoName } from '@/components/pictos/drawings';
import type { TenantType, UserRole } from '@/lib/auth/types';

import type { FigureId } from './figures';
import { TINTS } from './tints';

/** A figure of the first screen: a name, a number and a note. Its sign is in `figure-looks.ts`. */
export interface KpiConfig {
  /** What it counts. Its name is in `home.figures`. */
  figure: FigureId;
  /** The page that lists what it counts. */
  href?: string;
}

export interface ActionConfig {
  /** Its name is in `home.actions`. */
  label: keyof Messages['home']['actions'];
  href: string;
  picto: PictoName;
  /** Of its subject, as on the figures (`TINTS`). */
  tint: string;
  /** The one thing this role comes to do: the only filled button of the screen. */
  isMain?: boolean;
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

const JOURNAL: ActionConfig = {
  label: 'journal',
  href: '/journal',
  picto: 'journal',
  tint: TINTS.family,
};
const MESSAGES: ActionConfig = {
  label: 'messages',
  href: '/messages',
  picto: 'mail',
  tint: TINTS.care,
};
const REGISTER: ActionConfig = {
  label: 'rollCall',
  href: '/absences',
  picto: 'rollcall',
  tint: TINTS.presence,
};
const ACTIVITIES: ActionConfig = {
  label: 'activities',
  href: '/activities',
  picto: 'palette',
  tint: TINTS.activity,
};
const ANNOUNCE: ActionConfig = {
  label: 'announce',
  href: '/announcements',
  picto: 'megaphone',
  tint: TINTS.family,
};
const INVOICES: ActionConfig = {
  label: 'invoices',
  href: '/payments',
  picto: 'invoice',
  tint: TINTS.money,
};
const REPORT_CARDS: ActionConfig = {
  label: 'reportCards',
  href: '/bulletins',
  picto: 'report',
  tint: TINTS.study,
};

/** The gesture a teacher makes most: it opens in one press, before anything else. */
const CALL_THE_REGISTER: ActionConfig = { ...REGISTER, isMain: true };

const PHOTOS: KpiConfig = { figure: 'photos', href: '/journal' };
const CHILDREN_PRESENT: KpiConfig = { figure: 'present', href: '/absences' };

const DIRECTION_OF_A_PRIMARY: DashboardConfig = {
  kpis: [
    { figure: 'pupils', href: '/students' },
    { figure: 'attendance', href: '/absences' },
    { figure: 'overdueInvoices', href: LATE_INVOICES },
    { figure: 'average', href: '/notes' },
  ],
  actions: [
    REGISTER,
    { label: 'payments', href: '/payments', picto: 'coins', tint: TINTS.money },
    { label: 'addPupil', href: '/students/new', picto: 'newPupil', tint: TINTS.people },
    ANNOUNCE,
  ],
  panels: ['absences', 'grades'],
};

const DIRECTION_OF_A_NURSERY: DashboardConfig = {
  kpis: [
    { figure: 'pupils', href: '/students' },
    CHILDREN_PRESENT,
    { figure: 'journal', href: '/journal' },
    PHOTOS,
  ],
  actions: [JOURNAL, ACTIVITIES, REGISTER, ANNOUNCE],
  panels: ['journal', 'absences'],
};

const TEACHER_OF_A_PRIMARY: DashboardConfig = {
  kpis: [
    { figure: 'ownPupils', href: '/students' },
    { figure: 'testsToGrade', href: '/evaluations' },
    { figure: 'lessons', href: '/schedule' },
  ],
  actions: [
    CALL_THE_REGISTER,
    { label: 'evaluations', href: '/evaluations', picto: 'pencil', tint: TINTS.study },
    MESSAGES,
    REPORT_CARDS,
  ],
  panels: ['grades'],
};

const EDUCATOR: DashboardConfig = {
  kpis: [{ figure: 'ownPupils', href: '/students' }, CHILDREN_PRESENT, PHOTOS],
  actions: [CALL_THE_REGISTER, JOURNAL, ACTIVITIES, MESSAGES],
  panels: ['journal'],
};

const PARENT_OF_A_PUPIL: DashboardConfig = {
  // How many children a parent has is no news to them: it is not counted here.
  kpis: [
    { figure: 'newGrades', href: '/notes' },
    { figure: 'amountDue', href: '/payments' },
  ],
  actions: [
    REPORT_CARDS,
    INVOICES,
    MESSAGES,
    { label: 'schedule', href: '/schedule', picto: 'calendar', tint: TINTS.people },
  ],
  panels: ['grades'],
};

const PARENT_OF_A_NURSERY: DashboardConfig = {
  kpis: [
    { figure: 'childAttendance', href: '/absences' },
    PHOTOS,
    { figure: 'activities', href: '/activities' },
  ],
  actions: [JOURNAL, ACTIVITIES, MESSAGES, INVOICES],
  panels: ['journal'],
};

const STAFF: DashboardConfig = {
  kpis: [
    { figure: 'meals', href: '/canteen/reservations' },
    { figure: 'buses', href: '/transport' },
    { figure: 'infirmary', href: '/health' },
  ],
  actions: [
    { label: 'canteen', href: '/canteen', picto: 'meal', tint: TINTS.money },
    { label: 'transport', href: '/transport', picto: 'bus', tint: TINTS.activity },
    { label: 'health', href: '/health', picto: 'heart', tint: TINTS.care },
    { label: 'reportIncident', href: '/security', picto: 'shield', tint: TINTS.family },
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
