import { ATTENDANCE_STATUS_LABELS } from '@/components/attendance/attendance-status-badge';
import { RELATION_LABELS } from '@/components/students/relation-options';
import { REGIME_LABELS } from '@/lib/api/canteen';
import { ROLE_NAMES } from '@/lib/school/role-names';
import type { SchoolTerms } from '@/lib/school/use-school-terms';

/**
 * What each detail of a trace is called, in the order they are read: the database
 * gives them back in its own. One that is missing here is shown under its own name.
 */
export const detailNames = (terms: SchoolTerms): Record<string, string> => ({
  studentId: terms.student,
  studentIds: terms.students,
  classId: terms.class,
  ...DETAIL_NAMES,
});

/** Says nothing to a school: where a file is kept, or whether an e-mail left. */
export const TECHNICAL_DETAILS = ['archiveBytes', 'emailDelivered', 'objectKey', 'operator'];

const DETAIL_NAMES: Record<string, string> = {
  // Who and what
  resource: 'Ressource',
  accountId: 'Compte',
  accountIds: 'Comptes',
  parentUserId: 'Parent',
  employeeId: 'Employé',
  staffUserId: 'Rendez-vous avec',
  role: 'Rôle',
  relationType: "Lien avec l'enfant",
  isPrimaryContact: 'Contact principal',
  origin: 'Origine',
  linkedAt: 'Rattaché le',
  links: 'Rattachements',
  evaluationId: 'Évaluation',
  subjectId: 'Matière',
  gradePeriodId: 'Période',
  fromClassId: 'De',
  to: 'Vers',
  authorId: 'Écrit par',
  previousAuthorId: 'Saisi auparavant par',
  reportedById: 'Signalé par',
  email: 'Adresse e-mail',
  reason: 'Motif',

  // What was done
  entity: 'Liste',
  count: 'Nombre',
  rowCount: 'Nombre de lignes',
  imported: 'Lignes enregistrées',
  columns: 'Colonnes',
  records: 'Fiches',
  entries: 'Fiches',
  changes: 'Corrections',
  moves: 'Passages',
  before: 'Avant',
  after: 'Après',
  fromYear: 'Année quittée',
  toYear: 'Année suivante',

  // Pupils and accounts
  firstName: 'Prénom',
  lastName: 'Nom',
  dateOfBirth: 'Date de naissance',
  sex: 'Sexe',
  nationality: 'Nationalité',
  motherTongue: 'Langue maternelle',
  enrollmentDate: "Date d'inscription",
  previousSchooling: 'Scolarité antérieure',
  siblingsCount: 'Frères et sœurs',
  addressLine: 'Adresse',
  city: 'Ville',
  postalCode: 'Code postal',
  country: 'Pays',
  medicalNotes: 'Notes médicales',
  photoUrl: 'Photo',
  parentEmail: 'Adresse e-mail du parent',
  classroom: 'Nom de la classe',
  phone: 'Téléphone',
  locale: 'Langue',

  // Marks and homework
  name: 'Nom',
  title: 'Titre',
  code: 'Code',
  emoji: 'Symbole',
  coefficient: 'Coefficient',
  levels: 'Niveaux',
  schoolYear: 'Année scolaire',
  date: 'Date',
  dueDate: 'À rendre le',
  maxScore: 'Barème',
  score: 'Note',
  gradeCount: 'Nombre de notes',
  grades: 'Notes',
  overallAverage: 'Moyenne générale',
  previous: 'Auparavant',
  instructions: 'Consigne',
  attachmentUrl: 'Pièce jointe',

  // Health, meals and safety
  bloodType: 'Groupe sanguin',
  allergies: 'Allergies',
  chronicConditions: 'Maladies chroniques',
  medications: 'Traitements',
  dietaryRestrictions: 'Restrictions alimentaires',
  doctorName: 'Médecin',
  doctorPhone: 'Téléphone du médecin',
  emergencyContactName: "Contact d'urgence",
  emergencyContactPhone: "Téléphone du contact d'urgence",
  visitedAt: 'Date et heure',
  treatment: 'Soin apporté',
  temperature: 'Température',
  outcome: 'Issue',
  vaccineName: 'Vaccin',
  administeredAt: 'Fait le',
  nextDueAt: 'Rappel le',
  regime: 'Régime',
  active: 'En cours',
  type: 'Type',
  severity: 'Gravité',
  occurredAt: 'Date et heure',
  conductedAt: 'Date et heure',
  durationMin: 'Durée en minutes',
  location: 'Lieu',
  resolutionNote: 'Suite donnée',
  visitorName: 'Visiteur',
  checkInAt: 'Arrivée',
  checkOutAt: 'Départ',
  badgeNumber: 'Badge',

  // Contracts, leaves and pay
  period: 'Mois',
  startDate: 'Début',
  endDate: 'Fin',
  startsAt: 'Date et heure',
  statusBefore: 'Statut précédent',
  weeklyHours: 'Heures par semaine',
  baseSalary: 'Salaire de base',
  grossSalary: 'Salaire brut',
  totalDeductions: 'Retenues',
  netSalary: 'Salaire net',
  issuedAt: 'Émise le',
  components: 'Lignes',

  status: 'Statut',
  description: 'Description',
  notes: 'Notes libres',
  comment: 'Commentaire',
};

/** Codes that mean the same wherever they stand. */
export const CODES: Record<string, string> = {
  ...ROLE_NAMES,
  ...RELATION_LABELS,
  ...REGIME_LABELS,
  ...ATTENDANCE_STATUS_LABELS,
  ACTIVE: 'Actif',
  ALUMNI: 'Parti',
  ENDED: 'Terminé',
  PENDING: 'En attente',
  APPROVED: 'Accepté',
  REJECTED: 'Refusé',
  OPEN: 'En cours',
  RESOLVED: 'Résolu',
  GRADUATED: 'Fin de scolarité',
  MINOR: 'Mineur',
  MAJOR: 'Majeur',
  LOW: 'Faible',
  MEDIUM: 'Moyenne',
  HIGH: 'Élevée',
  FIRE: 'Incendie',
  EARTHQUAKE: 'Séisme',
  LOCKDOWN: 'Confinement',
  INTRUSION: 'Intrusion',
  THEFT: 'Vol',
  INJURY: 'Blessure',
};

/** Codes in ordinary words, which only mean something under their own name. */
export const CODES_OF: Record<string, Record<string, string>> = {
  reason: { 'bad-password': 'Mot de passe erroné', 'not-found': 'Aucun compte à cette adresse' },
  origin: {
    manual: 'Saisie directe',
    student_created: 'Ajout de la fiche',
    student_updated: 'Modification de la fiche',
    student_imported: 'Import',
    account_opened: 'Ouverture du compte',
  },
  entity: {
    parents: 'Parents',
    teachers: 'Enseignants',
    staff: 'Personnel',
    classes: 'Classes',
    subjects: 'Matières',
    'grade-periods': 'Trimestres',
    'meal-plans': 'Cantine (régimes et allergies)',
    'bus-routes': 'Lignes de bus',
    'transport-assignments': 'Affectations transport',
  },
};
