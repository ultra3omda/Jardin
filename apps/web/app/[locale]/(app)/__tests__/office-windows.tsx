import { anAccount } from '@/components/accounts/__tests__/an-account';
import { CorrectAccountDialog } from '@/components/accounts/correct-account-dialog';
import { ContractDialog } from '@/components/commercial/contract-dialog';
import { ContractDialogs } from '@/components/hr/contract-dialogs';
import { GeneratePayslip } from '@/components/hr/generate-payslip';
import { LeaveQuestions } from '@/components/hr/leave-questions';
import { PayslipWindow } from '@/components/hr/payslip-window';
import { RequestLeave } from '@/components/hr/request-leave';
import { SalaryWindow } from '@/components/hr/salary-window';
import { SimulationWindow } from '@/components/hr/simulation/simulation-window';
import { updateTeacher } from '@/lib/api/staff';

import { AnnouncementFormModal } from '../announcements/announcement-form-modal';
import { slot, TYPES } from '../appointments/__tests__/fake-appointments';
import { BookingModal } from '../appointments/booking-modal';
import { CreateSlotModal } from '../appointments/create-slot-modal';
import { CreateTypeModal } from '../appointments/create-type-modal';
import { CreateEventModal } from '../calendar/create-event-modal';
import { ClassFormDialog } from '../classes/class-form-dialog';
import {
  anOrganization,
  contractFile,
  STORAGE,
  uploadIssued,
} from '../commercial/__tests__/an-organization';
import { aContract, aLeave, aPayslip, peopleRoutes } from '../hr/__tests__/staff-file';
import { EditParentDialog } from '../parents/edit-parent-dialog';
import { ManageChildrenModal } from '../parents/manage-children-modal';
import { DeleteAccountDialog } from '../profile/delete-account-dialog';
import { GradePeriodModal } from '../settings/grade-periods/_components/grade-period-modal';
import { SubjectModal } from '../settings/subjects/_components/subject-modal';
import { LinkParentModal } from '../students/[id]/_components/link-parent-modal';
import { aStudentFile } from '../students/__tests__/a-student';
import { ManageSubjectsModal } from '../teachers/manage-subjects-modal';
import type { SendingWindow } from './sending-window';

const nothing = () => undefined;
const NADIA = anAccount('nadia', 'Nadia', { role: 'PARENT' });
const SALARY = 'Salaire de base (TND)';
const RAISE = { id: 'raise', effectiveOn: '2026-11-01', baseSalary: '1500' };
/** Two employees may have the same name: the list adds the address. */
const SALMA_IN_LIST = 'Salma Gharbi (salma@ecole.test)';

/** What the direction and the families send: the school, its accounts, its staff. */
export const OFFICE_WINDOWS: SendingWindow[] = [
  {
    file: 'announcements/announcement-form-modal.tsx',
    window: (onClose) => <AnnouncementFormModal onClose={onClose} />,
    typed: { Titre: 'Sortie au musée', Message: 'Vendredi, départ à neuf heures.' },
    send: 'Publier',
    sent: 'POST /api/announcements',
  },
  {
    file: 'appointments/booking-modal.tsx',
    window: (onClose) => <BookingModal slot={slot()} types={TYPES} onClose={onClose} />,
    typed: { Message: 'Au sujet de la lecture.' },
    send: 'Réserver',
    sent: 'POST /api/appointments',
    reads: { 'GET /api/students/my-children': () => [] },
    role: 'PARENT',
  },
  {
    file: 'appointments/create-slot-modal.tsx',
    window: (onClose) => <CreateSlotModal onClose={onClose} />,
    typed: { Jour: '2026-12-28', Début: '15:00', Fin: '15:30' },
    send: 'Créer le créneau',
    sent: 'POST /api/appointments/slots',
    role: 'TEACHER',
  },
  {
    file: 'appointments/create-type-modal.tsx',
    window: (onClose) => <CreateTypeModal onClose={onClose} />,
    typed: { Nom: 'Inscription' },
    send: 'Créer le type',
    sent: 'POST /api/appointments/types',
  },
  {
    file: 'calendar/create-event-modal.tsx',
    window: (onClose) => <CreateEventModal onClose={onClose} onAdded={nothing} />,
    typed: { Titre: 'Fête de fin d’année', Début: '2027-06-20', Fin: '2027-06-20' },
    send: 'Ajouter',
    sent: 'POST /api/calendar',
  },
  {
    file: 'classes/class-form-dialog.tsx',
    window: (onClose) => (
      <ClassFormDialog proposedYear="2026-2027" onClose={onClose} onSaved={nothing} />
    ),
    typed: { Nom: 'CP-B', Niveau: 'CP' },
    send: 'Créer la classe',
    sent: 'POST /api/classes',
  },
  {
    file: 'parents/edit-parent-dialog.tsx',
    window: (onClose) => <EditParentDialog parent={NADIA} onClose={onClose} />,
    typed: { Téléphone: '+216 20 000 003' },
    send: 'Enregistrer',
    sent: 'PATCH /api/parents/nadia',
  },
  {
    file: 'parents/manage-children-modal.tsx',
    window: (onClose) => <ManageChildrenModal parent={NADIA} onClose={onClose} />,
    typed: { 'Enfant à lier': 'Lina Ben Ali', "Lien avec l'enfant": 'Père' },
    send: 'Lier cet enfant',
    sent: 'POST /api/parent-relations',
    reads: { 'GET /api/parent-relations': () => ({ items: [], total: 0 }) },
  },
  {
    file: 'profile/delete-account-dialog.tsx',
    window: (onClose) => <DeleteAccountDialog open accessToken="token" onClose={onClose} />,
    typed: { 'Votre mot de passe actuel': 'un-mot-de-passe' },
    send: 'Supprimer mon compte',
    sent: 'POST /api/users/me/delete',
  },
  {
    file: 'settings/grade-periods/_components/grade-period-modal.tsx',
    window: (onClose) => <GradePeriodModal onClose={onClose} />,
    typed: { Nom: 'Trimestre 2', 'Date de début': '2027-01-04', 'Date de fin': '2027-03-31' },
    send: 'Créer',
    sent: 'POST /api/grade-periods',
  },
  {
    file: 'settings/subjects/_components/subject-modal.tsx',
    window: (onClose) => <SubjectModal onClose={onClose} />,
    typed: { Nom: 'Musique', 'Niveaux concernés': 'CP, CE1' },
    send: 'Créer',
    sent: 'POST /api/subjects',
  },
  {
    file: 'students/[id]/_components/link-parent-modal.tsx',
    window: (onClose) => <LinkParentModal student={aStudentFile()} links={[]} onClose={onClose} />,
    typed: { 'Compte parent': 'Nadia Gharbi', 'Contact principal': true },
    send: 'Lier ce parent',
    sent: 'POST /api/parent-relations',
    reads: { 'GET /api/parents': () => ({ items: [NADIA], total: 1 }) },
  },
  {
    file: 'teachers/manage-subjects-modal.tsx',
    window: (onClose) => <ManageSubjectsModal teacher={NADIA} onClose={onClose} />,
    typed: { Arabe: true },
    send: 'Enregistrer',
    sent: 'PATCH /api/teachers/nadia/subjects',
    reads: { 'GET /api/teachers/nadia/subjects': () => ({ items: [] }) },
  },
  {
    file: 'components/accounts/correct-account-dialog.tsx',
    window: (onClose) => (
      <CorrectAccountDialog
        title="Modifier l'enseignant"
        person={anAccount('salma', 'Salma')}
        update={updateTeacher}
        refresh={[]}
        saved="Enseignant enregistré."
        notSaved="L'enseignant n'est pas enregistré."
        onClose={onClose}
      />
    ),
    typed: { Prénom: 'Selma' },
    send: 'Enregistrer',
    sent: 'PATCH /api/teachers/salma',
  },
  {
    file: 'components/commercial/contract-dialog.tsx',
    window: (onClose) => <ContractDialog organization={anOrganization()} onClose={onClose} />,
    typed: {
      'Contrat signé (PDF)': contractFile(),
      'Date de signature': '2026-12-01',
      Début: '2027-01-01',
    },
    send: 'Enregistrer le contrat',
    sent: 'POST /api/commercial/organizations/jasmins/contract',
    reads: {
      'POST /api/commercial/contracts/upload-url': uploadIssued,
      [`PUT ${STORAGE}`]: () => null,
    },
    role: 'COMMERCIAL',
  },
  {
    file: 'components/hr/contract-dialogs.tsx',
    window: (onClose) => <ContractDialogs question={{ kind: 'create' }} onClose={onClose} />,
    typed: { Employé: SALMA_IN_LIST, [SALARY]: '1200', Début: '2027-01-04' },
    send: 'Créer le contrat',
    sent: 'POST /api/hr/contracts',
    reads: peopleRoutes(),
  },
  {
    file: 'components/hr/contract-dialogs.tsx',
    window: (onClose) => (
      <ContractDialogs question={{ kind: 'edit', contract: aContract() }} onClose={onClose} />
    ),
    typed: { 'Salaire au début du contrat (TND)': '1300' },
    send: 'Enregistrer',
    sent: 'PATCH /api/hr/contracts/contract-1',
  },
  {
    file: 'components/hr/end-contract.tsx',
    window: (onClose) => (
      <ContractDialogs question={{ kind: 'end', contract: aContract() }} onClose={onClose} />
    ),
    typed: { 'Motif de la fin': 'Démission' },
    send: 'Clôturer',
    sent: 'POST /api/hr/contracts/contract-1/end',
  },
  {
    file: 'components/hr/generate-payslip.tsx',
    window: (onClose) => <GeneratePayslip onMade={nothing} onClose={onClose} />,
    typed: { Mois: '2026-11', Employé: SALMA_IN_LIST },
    send: 'Générer',
    sent: 'POST /api/hr/payslips',
    reads: peopleRoutes(),
  },
  {
    file: 'components/hr/simulation/simulation-window.tsx',
    window: (onClose) => <SimulationWindow onClose={onClose} />,
    typed: { Mois: '2027-01', 'Salaire brut (TND)': '2000' },
    send: 'Calculer',
    sent: 'POST /api/hr/payslip-simulations',
  },
  {
    file: 'components/hr/payslip-frame.tsx',
    window: (onClose) => <PayslipWindow id="payslip-1" onClose={onClose} />,
    typed: { Libellé: 'Prime de rentrée', 'Montant (TND)': '50' },
    send: 'Ajouter',
    sent: 'POST /api/hr/payslips/payslip-1/components',
    reads: { 'GET /api/hr/payslips/payslip-1': () => aPayslip() },
  },
  {
    file: 'components/hr/payslip-frame.tsx',
    window: (onClose) => <PayslipWindow id="payslip-1" onClose={onClose} />,
    send: 'Retirer : Avance',
    sent: 'DELETE /api/hr/payslips/payslip-1/components/line-1',
    reads: {
      'GET /api/hr/payslips/payslip-1': () =>
        aPayslip({
          components: [{ id: 'line-1', label: 'Avance', kind: 'DEDUCTION', amount: '50' }],
        }),
    },
  },
  {
    file: 'components/hr/payslip-frame.tsx',
    window: (onClose) => <PayslipWindow id="payslip-1" onClose={onClose} />,
    send: 'Générer une nouvelle fiche',
    sent: 'POST /api/hr/payslips',
    reads: { 'GET /api/hr/payslips/payslip-1': () => aPayslip({ status: 'CANCELLED' }) },
  },
  {
    file: 'components/hr/reason-dialog.tsx',
    window: (onClose) => (
      <LeaveQuestions question={{ kind: 'refuse', leave: aLeave() }} onClose={onClose} />
    ),
    typed: { 'Motif du refus': 'Trois absences ce jour-là.' },
    send: 'Refuser',
    sent: 'POST /api/hr/leaves/leave-1/review',
  },
  {
    file: 'components/hr/request-leave.tsx',
    window: (onClose) => <RequestLeave onClose={onClose} />,
    typed: { Début: '2027-01-04', Fin: '2027-01-06' },
    send: 'Envoyer la demande',
    sent: 'POST /api/hr/leaves',
    role: 'STAFF',
  },
  {
    file: 'components/hr/salary-window.tsx',
    window: (onClose) => <SalaryWindow contract={aContract()} onClose={onClose} />,
    typed: { 'Nouveau salaire de base (TND)': '1550', 'À compter du': '2027-01-01' },
    send: 'Enregistrer',
    sent: 'POST /api/hr/contracts/contract-1/salary-steps',
  },
  {
    file: 'components/hr/salary-window.tsx',
    window: (onClose) => (
      <SalaryWindow contract={aContract({ salarySteps: [RAISE] })} onClose={onClose} />
    ),
    send: 'Retirer : à partir du 01/11/2026',
    sent: 'DELETE /api/hr/contracts/contract-1/salary-steps/raise',
  },
];
