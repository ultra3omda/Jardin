import type { TenantType, UserRole } from '@/lib/auth/types';
import { schoolTermsOf, type SchoolTerms } from '@/lib/school/use-school-terms';

import { ICONS } from './icons';
import type { NavItem, NavSection } from './menu';

/** A mixed school has the menu of a nursery and the one of a primary school. */
interface School {
  terms: SchoolTerms;
  hasNursery: boolean;
  hasPrimary: boolean;
}

/** What each role finds in a school: every page made for it, and no other. */
export function schoolMenu(role: UserRole, type: TenantType): NavSection[] {
  const school: School = {
    terms: schoolTermsOf(type),
    hasNursery: type !== 'PRIMARY_SCHOOL',
    hasPrimary: type !== 'KINDERGARTEN',
  };
  return sectionsFor(role, school).filter(({ items }) => items.length > 0);
}

function sectionsFor(role: UserRole, school: School): NavSection[] {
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

function page(id: string, label: string, href = `/${id}`, icon = ICONS[id]): NavItem {
  return { id, label, href, icon };
}

function section(id: string, label: string, items: NavItem[]): NavSection {
  return { id, label, items };
}

function only(isThere: boolean, ...items: NavItem[]): NavItem[] {
  return isThere ? items : [];
}

function home(label: string): NavSection {
  return section('accueil', 'Accueil', [page('dashboard', label)]);
}

const ACTIVITIES = page('activities', 'Activités');
const DISCIPLINE = page('discipline', 'Discipline');
const EVALUATIONS = page('evaluations', 'Évaluations');
const HEALTH = page('health', 'Santé');
const HOMEWORK = page('homework', 'Devoirs', '/homework', ICONS.evaluations);
const IMPORTS = page('imports', 'Importer');
const OBSERVATIONS = page('observations', 'Observations');
const REPORT_CARDS = page('bulletins', 'Bulletins');
const ROLL_CALLS = page('absences', 'Présences/Absences');
const SECURITY = page('security', 'Sécurité');
const TRANSPORT = page('transport', 'Transport');

const CANTEEN = page('canteen', 'Cantine');
const CANTEEN_OFFICE = [
  CANTEEN,
  page('canteenDishes', 'Plats', '/canteen/dishes'),
  page('canteenReservations', 'Réservations cantine', '/canteen/reservations'),
  page('canteenStats', 'Stats cantine', '/canteen/stats'),
];

const COMMUNICATION = section('communication', 'Communication', [
  page('messages', 'Messages'),
  page('announcements', 'Annonces'),
  page('calendar', 'Calendrier'),
  page('appointments', 'Rendez-vous'),
]);

const PROFILE = page('profile', 'Profil', '/profile', ICONS.branding);
const ACCOUNT = section('compte', 'Compte', [PROFILE]);
/** Those who work at the school, the direction aside, also find their own contract and leave. */
const EMPLOYEE_ACCOUNT = section('compte', 'Compte', [
  page('ownFile', 'Mon dossier', '/mon-dossier', ICONS.hrPayroll),
  PROFILE,
]);

const FINANCE = section('finance', 'Finance', [
  page('billing', 'Facturation'),
  page('feeTypes', 'Référentiel de frais', '/frais/types'),
  page('feeAssign', 'Affectation de frais', '/frais/affectation'),
  page('feeUnpaid', 'Impayés', '/frais/impayes'),
  page('payments', 'Paiements'),
  page('cashRegister', 'Caisse', '/caisse'),
  page('cashClosures', 'Clôtures', '/caisse/closures'),
  page('expenses', 'Dépenses', '/depenses'),
  page('suppliers', 'Fournisseurs', '/fournisseurs'),
]);

function directionMenu({ terms, hasNursery, hasPrimary }: School): NavSection[] {
  return [
    home('Tableau de bord'),
    section('scolarite', 'Scolarité', [
      page('students', terms.students),
      page('classes', terms.classes),
      page('enrollments', 'Inscriptions'),
      page('schedule', 'Emploi du temps'),
      page('teachers', terms.teachers),
      page('parents', 'Parents'),
      page('classPromotion', 'Passage de classe', '/classes/promotion'),
    ]),
    section('pedagogie', 'Pédagogie', [
      ...only(hasPrimary, page('notes', 'Notes'), REPORT_CARDS, EVALUATIONS, HOMEWORK),
      ...only(hasNursery, page('journal', 'Journal quotidien')),
      ...only(!hasPrimary, ACTIVITIES),
      OBSERVATIONS,
    ]),
    section('vieEcole', 'Vie école', [
      ROLL_CALLS,
      ...only(hasPrimary, DISCIPLINE),
      ...CANTEEN_OFFICE,
      TRANSPORT,
      HEALTH,
      ...only(hasPrimary, ACTIVITIES),
      SECURITY,
    ]),
    FINANCE,
    section('rh', 'RH', [page('hr', 'Contrats · Congés · Paie', '/hr', ICONS.hrPayroll)]),
    COMMUNICATION,
    section('parametres', 'Paramètres', [
      page('establishment', 'Établissement', '/settings/establishment'),
      ...only(
        hasPrimary,
        page('subjects', 'Matières', '/settings/subjects'),
        page('gradePeriods', 'Périodes', '/settings/grade-periods'),
      ),
      page('branding', 'Apparence', '/settings/branding'),
      IMPORTS,
      page('activityJournal', 'Journal d’activité', '/settings/activity'),
    ]),
    ACCOUNT,
  ];
}

function teacherMenu({ terms, hasNursery, hasPrimary }: School): NavSection[] {
  return [
    home(hasPrimary ? 'Tableau de bord' : 'Ma journée'),
    section('pedagogie', hasPrimary ? 'Pédagogie' : 'Vie quotidienne', [
      ...only(hasNursery, page('journal', 'Journal du jour')),
      ...only(hasPrimary, page('notes', 'Saisir les notes'), EVALUATIONS, HOMEWORK, REPORT_CARDS),
      ROLL_CALLS,
      ...only(hasPrimary, DISCIPLINE),
      ACTIVITIES,
      OBSERVATIONS,
    ]),
    section('scolarite', 'Scolarité', [
      page('classes', terms.classes),
      page('students', terms.students),
      page('schedule', 'Mon emploi du temps'),
    ]),
    COMMUNICATION,
    EMPLOYEE_ACCOUNT,
  ];
}

function familyMenu({ hasNursery, hasPrimary }: School): NavSection[] {
  return [
    section('mesEnfants', 'Mes enfants', [
      page('dashboard', hasPrimary ? 'Mes enfants' : 'Mon enfant'),
    ]),
    section('pedagogie', hasPrimary ? 'Scolarité' : 'Quotidien', [
      ...only(hasNursery, page('journal', 'Journal du jour')),
      ...only(hasPrimary, page('notes', 'Notes'), REPORT_CARDS, HOMEWORK),
      page('schedule', 'Emploi du temps'),
      ...only(!hasPrimary, ACTIVITIES),
      OBSERVATIONS,
    ]),
    section('vieEcole', 'Vie école', [
      page('absences', 'Présences'),
      ...only(hasPrimary, DISCIPLINE, ACTIVITIES),
      CANTEEN,
      TRANSPORT,
      HEALTH,
    ]),
    COMMUNICATION,
    section('finance', 'Finance', [page('payments', 'Mes factures')]),
    ACCOUNT,
  ];
}

function staffMenu({ terms, hasPrimary }: School): NavSection[] {
  return [
    home('Tableau opérations'),
    section('scolarite', terms.students, [
      page('students', 'Annuaire'),
      page('classes', terms.classes),
    ]),
    section('vieEcole', 'Vie école', [ROLL_CALLS, ...CANTEEN_OFFICE, TRANSPORT, HEALTH, SECURITY]),
    section('pedagogie', 'Pédagogie', only(hasPrimary, REPORT_CARDS)),
    section('outils', 'Outils', [IMPORTS]),
    COMMUNICATION,
    EMPLOYEE_ACCOUNT,
  ];
}
