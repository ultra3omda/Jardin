import type { TenantType, UserRole } from '@/lib/auth/types';

import { ACCOUNT, domain, group, page, type MenuDomain, type MenuPage } from './menu-parts';

/** A mixed school has the menu of a nursery and the one of a primary school. */
interface School {
  hasNursery: boolean;
  hasPrimary: boolean;
}

/** What each role finds in a school: every page made for it, and no other. */
export function schoolMenu(role: UserRole, type: TenantType): MenuDomain[] {
  const school: School = {
    hasNursery: type !== 'PRIMARY_SCHOOL',
    hasPrimary: type !== 'KINDERGARTEN',
  };
  return domainsFor(role, school).filter(({ items }) => items.length > 0);
}

function domainsFor(role: UserRole, school: School): MenuDomain[] {
  switch (role) {
    case 'SCHOOL_ADMIN':
      return directionMenu(school);
    case 'TEACHER':
      return teacherMenu(school);
    case 'PARENT':
      return familyMenu(school);
    case 'STAFF':
      return staffMenu(school);
    default:
      return [];
  }
}

function only(isThere: boolean, ...pages: MenuPage[]): MenuPage[] {
  return isThere ? pages : [];
}

const HOME = domain('accueil', 'home', [page('dashboard')]);

const ACTIVITIES = page('activities');
const BULLETINS = page('bulletins');
const CLASSES = page('classes');
const DISCIPLINE = page('discipline');
const EVALUATIONS = page('evaluations');
const HEALTH = page('health');
const HOMEWORK = page('homework');
const IMPORTS = page('imports');
const JOURNAL = page('journal');
const MARKS_TO_ENTER = page('notes', { name: 'enterNotes' });
const OBSERVATIONS = page('observations');
const ROLL_CALLS = page('absences');
const SECURITY = page('security');
const STUDENTS = page('students');
const TRANSPORT = page('transport');

const CANTEEN = page('canteen');
const CANTEEN_OFFICE = [
  CANTEEN,
  page('canteenDishes', { href: '/canteen/dishes', under: 'canteen' }),
  page('canteenReservations', { href: '/canteen/reservations', under: 'canteen' }),
  page('canteenStats', { href: '/canteen/stats', under: 'canteen' }),
];

const COMMUNICATION = domain('communication', 'communication', [
  page('messages'),
  page('announcements'),
  page('calendar'),
  page('appointments'),
]);

/** Those who work at the school, the direction aside, also find their own contract and leave. */
const EMPLOYEE_ACCOUNT = domain('compte', 'account', [
  page('ownFile', { href: '/mon-dossier' }),
  ...ACCOUNT.items,
]);

const FINANCE = domain('finance', 'finance', [
  ...group('families', [
    page('billing'),
    page('payments'),
    page('feeUnpaid', { href: '/frais/impayes' }),
    page('feeTypes', { href: '/frais/types' }),
    page('feeAssign', { href: '/frais/affectation' }),
  ]),
  ...group('cash', [
    page('cashRegister', { href: '/caisse' }),
    page('cashClosures', { href: '/caisse/closures' }),
    page('expenses', { href: '/depenses' }),
    page('suppliers', { href: '/fournisseurs' }),
  ]),
  ...group('klasso', [page('subscription', { href: '/billing/subscription' })]),
]);

function directionMenu({ hasNursery, hasPrimary }: School): MenuDomain[] {
  return [
    HOME,
    domain('scolarite', 'schooling', [
      STUDENTS,
      CLASSES,
      page('enrollments'),
      page('schedule'),
      page('teachers'),
      page('parents'),
      page('classPromotion', { href: '/classes/promotion' }),
    ]),
    domain('pedagogie', 'teaching', [
      ...only(hasPrimary, MARKS_TO_ENTER, BULLETINS, EVALUATIONS, HOMEWORK),
      ...only(hasNursery, JOURNAL),
      ...only(!hasPrimary, ACTIVITIES),
      OBSERVATIONS,
    ]),
    domain('vieEcole', 'schoolLife', [
      ROLL_CALLS,
      ...only(hasPrimary, DISCIPLINE),
      ...CANTEEN_OFFICE,
      TRANSPORT,
      HEALTH,
      ...only(hasPrimary, ACTIVITIES),
      SECURITY,
    ]),
    FINANCE,
    domain('rh', 'staff', [page('hr')]),
    COMMUNICATION,
    domain('parametres', 'settings', [
      page('establishment', { href: '/settings/establishment' }),
      ...only(
        hasPrimary,
        page('subjects', { href: '/settings/subjects' }),
        page('gradePeriods', { href: '/settings/grade-periods' }),
      ),
      page('branding', { href: '/settings/branding' }),
      IMPORTS,
      page('activityJournal', { href: '/settings/activity' }),
    ]),
    ACCOUNT,
  ];
}

function teacherMenu({ hasNursery, hasPrimary }: School): MenuDomain[] {
  return [
    hasPrimary ? HOME : domain('accueil', 'home', [page('dashboard', { name: 'myDay' })]),
    domain('pedagogie', hasPrimary ? 'teaching' : 'everyDay', [
      ...only(hasNursery, JOURNAL),
      ...only(hasPrimary, MARKS_TO_ENTER, EVALUATIONS, HOMEWORK, BULLETINS),
      ROLL_CALLS,
      ...only(hasPrimary, DISCIPLINE),
      ACTIVITIES,
      OBSERVATIONS,
    ]),
    domain('scolarite', 'schooling', [CLASSES, STUDENTS, page('schedule', { name: 'mySchedule' })]),
    COMMUNICATION,
    EMPLOYEE_ACCOUNT,
  ];
}

function familyMenu({ hasNursery, hasPrimary }: School): MenuDomain[] {
  return [
    domain('mesEnfants', 'children', [page('dashboard', { name: 'myChildren' })]),
    domain('pedagogie', hasPrimary ? 'schooling' : 'everyDay', [
      ...only(hasNursery, JOURNAL),
      ...only(hasPrimary, page('notes'), BULLETINS, HOMEWORK),
      page('schedule'),
      ...only(!hasPrimary, ACTIVITIES),
      OBSERVATIONS,
    ]),
    domain('vieEcole', 'schoolLife', [
      ROLL_CALLS,
      ...only(hasPrimary, DISCIPLINE, ACTIVITIES),
      CANTEEN,
      TRANSPORT,
      HEALTH,
    ]),
    COMMUNICATION,
    domain('finance', 'finance', [page('payments', { name: 'myInvoices' })]),
    ACCOUNT,
  ];
}

function staffMenu({ hasPrimary }: School): MenuDomain[] {
  return [
    HOME,
    domain('scolarite', 'schooling', [STUDENTS, CLASSES]),
    domain('vieEcole', 'schoolLife', [ROLL_CALLS, ...CANTEEN_OFFICE, TRANSPORT, HEALTH, SECURITY]),
    domain('pedagogie', 'teaching', only(hasPrimary, BULLETINS)),
    domain('outils', 'tools', [IMPORTS]),
    COMMUNICATION,
    EMPLOYEE_ACCOUNT,
  ];
}
