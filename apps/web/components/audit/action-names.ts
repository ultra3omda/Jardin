import type { SchoolTerms } from '@/lib/school/use-school-terms';

type PupilWords = Pick<SchoolTerms, 'student' | 'students'>;

/** The actions about one thing, as a director looks for them. */
export interface ActionGroup {
  label: string;
  /** What they all begin with: `student.`. */
  beginning: string;
  actions: [action: string, name: string][];
}

export function actionGroups(words: PupilWords): ActionGroup[] {
  const names = Object.entries(actionNames(words));
  return [['student.', words.students], ...GROUPS].map(([beginning, label]) => ({
    label,
    beginning,
    actions: names.filter(([action]) => action.startsWith(beginning)),
  }));
}

/**
 * What the journal calls each action that the API writes for a school. A test of
 * the API reads this file (`action-names.spec.ts`): it fails for an action that has
 * no name here.
 */
export const actionNames = ({ student, students }: PupilWords): Record<string, string> => ({
  'student.created': `${student} ajouté`,
  'student.updated': `${student} modifié`,
  'student.deleted': `${student} archivé`,
  'student.restored': `${student} restauré`,
  'student.bulk_imported': `${students} importés`,
  'student.exported': `${students} exportés`,
  'student.class_attached': `${student} rattaché à sa classe`,
  ...NAMES,
});

const GROUPS: [beginning: string, label: string][] = [
  ['parent_link.', 'Parents rattachés'],
  ['class.', 'Passage de classe'],
  ['grade.', 'Notes'],
  ['evaluation.', 'Évaluations'],
  ['bulletin.', 'Bulletins'],
  ['subject.', 'Matières'],
  ['period.', 'Périodes'],
  ['homework.', 'Devoirs'],
  ['homework_submission.', 'Rendus de devoirs'],
  ['attendance.', 'Présences'],
  ['journal.', 'Journal quotidien'],
  ['observation.', 'Observations'],
  ['activity.', 'Activités'],
  ['activity_report.', "Comptes rendus d'activité"],
  ['discipline.', 'Discipline'],
  ['health_record.', 'Carnets de santé'],
  ['infirmary_visit.', 'Infirmerie'],
  ['vaccination.', 'Vaccins'],
  ['meal_plan.', 'Régimes et allergies'],
  ['security_incident.', 'Incidents de sécurité'],
  ['safety_drill.', 'Exercices de sécurité'],
  ['visitor_log.', 'Visiteurs'],
  ['announcement.', 'Annonces'],
  ['appointment.', 'Rendez-vous'],
  ['invoice.', 'Factures'],
  ['payment.', 'Paiements'],
  ['cash_session.', 'Caisse'],
  ['contract.', 'Contrats'],
  ['leave.', 'Congés'],
  ['payslip.', 'Fiches de paie'],
  ['import.', 'Imports'],
  ['users.', 'Comptes'],
  ['auth.', 'Connexions'],
  ['demo.', 'Démonstration'],
  ['onboarding.', 'Établissement'],
  ['ops.', 'Interventions de Klasso'],
];

const NAMES: Record<string, string> = {
  'parent_link.created': 'Parent rattaché',
  'parent_link.updated': 'Rattachement modifié',
  'parent_link.deleted': 'Parent détaché',
  'class.promotion_committed': 'Passage de classe effectué',
  'class.promotion_undone': 'Passage de classe annulé',

  'grade.created': 'Note saisie',
  'grade.updated': 'Note modifiée',
  'grade.deleted': 'Note effacée',
  'evaluation.updated': 'Évaluation modifiée',
  'evaluation.deleted': 'Évaluation supprimée',
  'bulletin.issued': 'Bulletin généré',
  'bulletin.reissued': 'Bulletin généré à nouveau',
  'subject.updated': 'Matière modifiée',
  'subject.archived': 'Matière archivée',
  'subject.restored': 'Matière restaurée',
  'subject.deleted': 'Matière supprimée',
  'period.updated': 'Période modifiée',
  'period.closed': 'Période clôturée',
  'period.reopened': 'Période rouverte',
  'period.deleted': 'Période supprimée',
  'homework.updated': 'Devoir modifié',
  'homework.deleted': 'Devoir supprimé',
  'homework_submission.updated': 'Rendu de devoir modifié',

  'attendance.corrected': 'Appel corrigé',
  'journal.updated': 'Journal quotidien modifié',
  'journal.deleted': 'Journal quotidien supprimé',
  'observation.updated': 'Observation modifiée',
  'observation.deleted': 'Observation supprimée',
  'activity.updated': 'Activité modifiée',
  'activity.deleted': 'Activité supprimée',
  'activity.participants_added': 'Participants ajoutés à une activité',
  'activity.participants_removed': "Participants retirés d'une activité",
  'activity_report.updated': "Compte rendu d'activité modifié",
  'discipline.updated': 'Incident de discipline modifié',
  'discipline.resolved': 'Incident de discipline résolu',
  'discipline.deleted': 'Incident de discipline supprimé',
  'health_record.created': 'Carnet de santé ouvert',
  'health_record.updated': 'Carnet de santé modifié',
  'health_record.deleted': 'Carnet de santé supprimé',
  'infirmary_visit.created': "Passage à l'infirmerie ajouté",
  'infirmary_visit.updated': "Passage à l'infirmerie modifié",
  'infirmary_visit.deleted': "Passage à l'infirmerie supprimé",
  'vaccination.created': 'Vaccin ajouté',
  'vaccination.updated': 'Vaccin modifié',
  'vaccination.deleted': 'Vaccin supprimé',
  'meal_plan.created': 'Régime ajouté',
  'meal_plan.updated': 'Régime modifié',
  'meal_plan.deleted': 'Régime supprimé',
  'security_incident.updated': 'Incident de sécurité modifié',
  'security_incident.resolved': 'Incident de sécurité résolu',
  'security_incident.deleted': 'Incident de sécurité supprimé',
  'safety_drill.updated': 'Exercice de sécurité modifié',
  'safety_drill.deleted': 'Exercice de sécurité supprimé',
  'visitor_log.updated': 'Visite modifiée',
  'visitor_log.deleted': 'Visite supprimée',

  'announcement.created': 'Annonce rédigée',
  'announcement.announced': 'Annonce envoyée',
  'appointment.requested': 'Rendez-vous demandé',
  'appointment.confirmed': 'Rendez-vous confirmé',
  'appointment.cancelled': 'Rendez-vous annulé',
  'appointment.completed': 'Rendez-vous tenu',
  'appointment.missed': 'Rendez-vous manqué',

  'invoice.created': 'Facture créée',
  'invoice.updated': 'Facture modifiée',
  'invoice.cancelled': 'Facture annulée',
  'payment.recorded': 'Paiement enregistré',
  'payment.reversed': 'Paiement annulé',
  'cash_session.opened': 'Caisse ouverte',
  'cash_session.closed': 'Caisse clôturée',

  'contract.created': 'Contrat ajouté',
  'contract.updated': 'Contrat modifié',
  'contract.ended': 'Contrat terminé',
  'contract.deleted': 'Contrat supprimé',
  'leave.requested': 'Congé demandé',
  'leave.approved': 'Congé accepté',
  'leave.refused': 'Congé refusé',
  'leave.cancelled': 'Congé annulé',
  'payslip.generated': 'Fiche de paie préparée',
  'payslip.component_added': 'Ligne ajoutée à une fiche de paie',
  'payslip.component_removed': "Ligne retirée d'une fiche de paie",
  'payslip.issued': 'Fiche de paie émise',
  'payslip.cancelled': 'Fiche de paie annulée',
  'payslip.deleted': 'Fiche de paie supprimée',

  'import.completed': 'Fichier importé',
  'users.account_opened': 'Compte ouvert',
  'users.account_updated': 'Compte modifié',
  'users.account_closed': 'Compte désactivé',
  'users.account_reopened': 'Compte réactivé',
  'users.subjects_changed': "Matières d'un enseignant modifiées",
  'users.password_changed': 'Mot de passe changé',
  'users.password_change_failed': 'Changement de mot de passe refusé',
  'users.password_refused': 'Mot de passe refusé',
  'users.profile_updated': 'Profil modifié',
  'users.session_revoked': 'Appareil déconnecté',
  'users.export_generated': 'Copie de ses données demandée',
  'users.soft_deleted': 'Compte supprimé par son titulaire',

  'auth.login.success': 'Connexion',
  'auth.login.failed': 'Connexion refusée',
  'auth.login.locked': "Connexion bloquée après trop d'essais",
  'auth.login.blocked.email_unverified': 'Connexion refusée : adresse non confirmée',
  'auth.logout': 'Déconnexion',
  'auth.register': 'Compte créé avec une invitation',
  'auth.password.forgot': 'Nouveau mot de passe demandé',
  'auth.password.reset': 'Mot de passe réinitialisé',
  'auth.email.verification_sent': 'Lien de confirmation envoyé',
  'auth.email.verified': 'Adresse e-mail confirmée',
  'auth.token_reuse_detected': 'Appareils déconnectés par sécurité',
  'demo.login': 'Visite de démonstration',

  'onboarding.completed': "Fiche de l'école remplie",
  'ops.tenant_admin.password_set': 'Mot de passe de la direction remplacé',
  'ops.import.completed': 'Données reprises par Klasso',
};
