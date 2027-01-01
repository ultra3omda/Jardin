import { AnnouncementSheet } from '@/components/announcements/announcement-sheet';
import { BookingSheet } from '@/components/appointments/booking-sheet';
import { MealPlanSheet } from '@/components/canteen/meal-plan-sheet';
import { MenuSheet } from '@/components/canteen/menu-sheet';
import { ContractSheet } from '@/components/hr/contract-sheet';
import { EndContractSheet } from '@/components/hr/end-contract-sheet';
import { LeaveQuestions } from '@/components/hr/leave-questions';
import { LeaveSheet } from '@/components/hr/leave-sheet';
import { PayslipWindow } from '@/components/hr/payslip-window';
import { SalarySheet } from '@/components/hr/salary-sheet';
import { CloseAccountSheet } from '@/components/profile/close-account-sheet';
import { PasswordSheet } from '@/components/profile/password-sheet';
import { DrillSheet } from '@/components/security/drill-sheet';
import { IncidentSheet } from '@/components/security/incident-sheet';
import { VisitSheet } from '@/components/security/visit-sheet';
import { AssignStudentsSheet } from '@/components/transport/assign-students-sheet';
import { LineSheet } from '@/components/transport/line-sheet';
import type { BusRoute } from '@/lib/api/transport';
import { slot } from './appointments';
import type { SendingSheet } from './sending-sheet';
import { contractOf, leaveOf, pageOf, payslipOf } from './staff-file';

const LINA = { id: 'lina', firstName: 'Lina', lastName: 'Ben Ali' };
const FOLLOW_UP = { id: 'follow-up', name: 'Suivi scolaire', durationMin: 20 };
const ADVANCE = { id: 'advance', label: 'Avance', kind: 'DEDUCTION', amount: '50' } as const;
const NORTH: BusRoute = {
  id: 'north',
  name: 'Ligne Nord',
  departureTime: '07:15',
  status: 'ACTIVE',
  stops: [],
  assignmentCount: 0,
  createdAt: '2026-09-01T08:00:00.000Z',
  updatedAt: '2026-09-01T08:00:00.000Z',
};
const RAISE = { id: 'raise', effectiveOn: '2026-11-01', baseSalary: '1500' };
const PAYSLIP = 'GET /api/hr/payslips/payslip-1';

/** What the direction and the families send: the school, its staff, their accounts. */
export const OFFICE_SHEETS: SendingSheet[] = [
  {
    file: 'announcements/announcement-sheet.tsx',
    sheet: (onClose) => <AnnouncementSheet announcement={null} onClose={onClose} />,
    typed: { Titre: 'Sortie au musée', Message: 'Vendredi, départ à neuf heures.' },
    send: 'Publier',
    sent: 'POST /api/announcements',
  },
  {
    file: 'appointments/booking-sheet.tsx',
    sheet: (onClose) => <BookingSheet slot={slot()} types={[FOLLOW_UP]} onClose={onClose} />,
    typed: { Message: 'Au sujet de la lecture.' },
    send: 'Réserver',
    sent: 'POST /api/appointments',
    reads: { 'GET /api/students/my-children': () => [] },
    role: 'PARENT',
  },
  {
    file: 'canteen/meal-plan-sheet.tsx',
    sheet: (onClose) => <MealPlanSheet student={LINA} plan={null} onClose={onClose} />,
    typed: { Allergies: 'Arachides' },
    send: 'Enregistrer',
    sent: 'POST /api/meal-plans',
  },
  {
    file: 'canteen/menu-sheet.tsx',
    sheet: (onClose) => <MenuSheet menu={null} onClose={onClose} />,
    typed: { Plat: 'Couscous' },
    send: 'Créer',
    sent: 'POST /api/canteen-menus',
  },
  {
    file: 'hr/contract-sheet.tsx',
    sheet: (onClose) => <ContractSheet contract={null} onClose={onClose} />,
    typed: { Employé: 'Sonia Ayari', 'Salaire de base (TND)': '1450', Début: '2027-01-04' },
    send: 'Créer le contrat',
    sent: 'POST /api/hr/contracts',
  },
  {
    file: 'hr/end-contract-sheet.tsx',
    sheet: (onClose) => <EndContractSheet contract={contractOf()} onClose={onClose} />,
    typed: { 'Motif de la fin': 'Démission' },
    send: 'Clôturer',
    sent: 'POST /api/hr/contracts/contract-1/end',
  },
  {
    file: 'hr/leave-sheet.tsx',
    sheet: (onClose) => <LeaveSheet onClose={onClose} />,
    typed: { Début: '2027-01-04', Fin: '2027-01-06' },
    send: 'Envoyer la demande',
    sent: 'POST /api/hr/leaves',
    role: 'STAFF',
  },
  {
    file: 'hr/payslip-window.tsx',
    sheet: (onClose) => <PayslipWindow onClose={onClose} />,
    typed: { Mois: '2026-11', Employé: 'Sonia Ayari' },
    send: 'Générer',
    sent: 'POST /api/hr/payslips',
  },
  {
    file: 'hr/payslip-window.tsx',
    sheet: (onClose) => <PayslipWindow id="payslip-1" onClose={onClose} />,
    typed: { Libellé: 'Prime de rentrée', 'Montant (TND)': '100' },
    send: 'Ajouter',
    sent: 'POST /api/hr/payslips/payslip-1/components',
    reads: { [PAYSLIP]: () => payslipOf() },
  },
  {
    file: 'hr/payslip-window.tsx',
    sheet: (onClose) => <PayslipWindow id="payslip-1" onClose={onClose} />,
    send: 'Retirer : Avance',
    sent: 'DELETE /api/hr/payslips/payslip-1/components/advance',
    reads: { [PAYSLIP]: () => payslipOf({ components: [ADVANCE] }) },
  },
  {
    file: 'hr/payslip-window.tsx',
    sheet: (onClose) => <PayslipWindow id="payslip-1" onClose={onClose} />,
    send: 'Générer une nouvelle fiche',
    sent: 'POST /api/hr/payslips',
    reads: { [PAYSLIP]: () => payslipOf({ status: 'CANCELLED' }) },
  },
  {
    file: 'hr/reason-sheet.tsx',
    sheet: (onClose) => (
      <LeaveQuestions question={{ decision: 'refuse', leave: leaveOf() }} onClose={onClose} />
    ),
    typed: { 'Motif du refus': 'Deux absents déjà cette semaine.' },
    send: 'Refuser',
    sent: 'POST /api/hr/leaves/leave-1/review',
  },
  {
    file: 'hr/salary-sheet.tsx',
    sheet: (onClose) => <SalarySheet contract={contractOf()} onClose={onClose} />,
    typed: { 'Nouveau salaire de base (TND)': '1550', 'À compter du': '2027-01-01' },
    send: 'Enregistrer',
    sent: 'POST /api/hr/contracts/contract-1/salary-steps',
  },
  {
    file: 'hr/salary-sheet.tsx',
    sheet: (onClose) => (
      <SalarySheet contract={contractOf({ salarySteps: [RAISE] })} onClose={onClose} />
    ),
    send: 'Retirer : à partir du 01/11/2026',
    sent: 'DELETE /api/hr/contracts/contract-1/salary-steps/raise',
  },
  {
    file: 'profile/close-account-sheet.tsx',
    sheet: (onClose) => <CloseAccountSheet onClose={onClose} />,
    typed: { 'Votre mot de passe actuel': 'un jardin de jasmin' },
    send: 'Supprimer mon compte',
    sent: 'POST /api/users/me/delete',
  },
  {
    file: 'profile/password-sheet.tsx',
    sheet: (onClose) => <PasswordSheet onClose={onClose} />,
    typed: {
      'Mot de passe actuel': 'un jardin de jasmin',
      'Nouveau mot de passe': 'une cour sous les oliviers',
      'Confirmez le mot de passe': 'une cour sous les oliviers',
    },
    send: 'Changer le mot de passe',
    sent: 'POST /api/users/me/password',
  },
  {
    file: 'security/drill-sheet.tsx',
    sheet: (onClose) => <DrillSheet onClose={onClose} />,
    typed: { Notes: 'Sirène trop faible dans la cour.' },
    send: 'Enregistrer',
    sent: 'POST /api/safety-drills',
  },
  {
    file: 'security/incident-sheet.tsx',
    sheet: (onClose) => <IncidentSheet onClose={onClose} />,
    typed: { Description: 'Portail resté ouvert.' },
    send: 'Signaler',
    sent: 'POST /api/security-incidents',
  },
  {
    file: 'security/visit-sheet.tsx',
    sheet: (onClose) => <VisitSheet onClose={onClose} />,
    typed: { 'Nom du visiteur': 'Mme Gharbi' },
    send: 'Enregistrer',
    sent: 'POST /api/visitor-logs',
  },
  {
    file: 'transport/assign-students-sheet.tsx',
    sheet: (onClose) => <AssignStudentsSheet route={NORTH} onClose={onClose} />,
    typed: { 'Lina Ben Ali': true },
    send: 'Enregistrer',
    sent: 'POST /api/transport-assignments',
    reads: { 'GET /api/transport-assignments': () => pageOf() },
  },
  {
    file: 'transport/line-sheet.tsx',
    sheet: (onClose) => <LineSheet onClose={onClose} />,
    typed: { 'Nom de la ligne': 'Ligne Nord', 'Heure de départ': '07:15' },
    send: 'Créer',
    sent: 'POST /api/bus-routes',
  },
];
