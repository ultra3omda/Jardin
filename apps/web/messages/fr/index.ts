import refusals from '@ecole-saas/shared/refusals/fr.json';
import inNursery from '@ecole-saas/shared/refusals/nursery/fr.json';

import accounts from './accounts.json';
import activities from './activities.json';
import activityJournal from './activityJournal.json';
import announcements from './announcements.json';
import appointments from './appointments.json';
import auth from './auth.json';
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
import fields from './fields.json';
import health from './health.json';
import home from './home.json';
import homework from './homework.json';
import hr from './hr.json';
import imports from './imports.json';
import journal from './journal.json';
import landing from './landing.json';
import marks from './marks.json';
import notifications from './notifications.json';
import observations from './observations.json';
import onboarding from './onboarding.json';
import parents from './parents.json';
import platform from './platform.json';
import profile from './profile.json';
import promotion from './promotion.json';
import reportCards from './reportCards.json';
import rollCall from './rollCall.json';
import sales from './sales.json';
import schedule from './schedule.json';
import schools from './schools.json';
import security from './security.json';
import settings from './settings.json';
import shell from './shell.json';
import students from './students.json';
import subjects from './subjects.json';
import teachers from './teachers.json';
import terms from './terms.json';
import transport from './transport.json';

const messages = {
  accounts,
  activities,
  activityJournal,
  announcements,
  appointments,
  auth,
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
  fields,
  health,
  home,
  homework,
  hr,
  imports,
  journal,
  landing,
  marks,
  notifications,
  observations,
  onboarding,
  parents,
  platform,
  profile,
  promotion,
  reportCards,
  rollCall,
  sales,
  schedule,
  schools,
  security,
  settings,
  shell,
  students,
  subjects,
  teachers,
  terms,
  transport,
};

export default messages;
