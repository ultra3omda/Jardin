import refusals from '@ecole-saas/shared/refusals/es.json';
import inNursery from '@ecole-saas/shared/refusals/nursery/es.json';

import accounts from './accounts.json';
import activities from './activities.json';
import activityJournal from './activityJournal.json';
import announcements from './announcements.json';
import appointments from './appointments.json';
import auth from './auth.json';
import caisse from './caisse.json';
import calendar from './calendar.json';
import canteen from './canteen.json';
import children from './children.json';
import classes from './classes.json';
import common from './common.json';
import conversations from './conversations.json';
import cookies from './cookies.json';
import demo from './demo.json';
import discipline from './discipline.json';
import errors from './errors.json';
import evaluations from './evaluations.json';
import expenses from './expenses.json';
import fees from './fees.json';
import fields from './fields.json';
import health from './health.json';
import home from './home.json';
import homework from './homework.json';
import hr from './hr.json';
import imports from './imports.json';
import invoices from './invoices.json';
import journal from './journal.json';
import landing from './landing.json';
import legalFiles from './legalFiles.json';
import marks from './marks.json';
import notifications from './notifications.json';
import observations from './observations.json';
import onboarding from './onboarding.json';
import parents from './parents.json';
import paySimulation from './paySimulation.json';
import platform from './platform.json';
import profile from './profile.json';
import promotion from './promotion.json';
import reportCards from './reportCards.json';
import rollCall from './rollCall.json';
import sales from './sales.json';
import schedule from './schedule.json';
import schoolContact from './schoolContact.json';
import schools from './schools.json';
import security from './security.json';
import settings from './settings.json';
import shell from './shell.json';
import students from './students.json';
import subjects from './subjects.json';
import subscription from './subscription.json';
import suppliers from './suppliers.json';
import teachers from './teachers.json';
import terms from './terms.json';
import transport from './transport.json';
import unpaid from './unpaid.json';

const messages = {
  accounts,
  activities,
  activityJournal,
  announcements,
  appointments,
  auth,
  caisse,
  calendar,
  canteen,
  children,
  classes,
  common,
  conversations,
  cookies,
  demo,
  discipline,
  errors: { ...errors, codes: refusals, inNursery },
  evaluations,
  expenses,
  fees,
  fields,
  health,
  home,
  homework,
  hr,
  imports,
  invoices,
  journal,
  landing,
  legalFiles,
  marks,
  notifications,
  observations,
  onboarding,
  parents,
  paySimulation,
  platform,
  profile,
  promotion,
  reportCards,
  rollCall,
  sales,
  schedule,
  schoolContact,
  schools,
  security,
  settings,
  shell,
  students,
  subjects,
  subscription,
  suppliers,
  teachers,
  terms,
  transport,
  unpaid,
};

export default messages;
