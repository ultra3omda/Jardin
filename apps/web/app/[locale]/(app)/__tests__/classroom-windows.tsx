import type { Activity } from '@/lib/api/activities';
import type { Evaluation } from '@/lib/api/evaluations';
import type { Observation } from '@/lib/api/observations';

import { ActivityDialog } from '../activities/activity-dialog';
import { ActivityReportModal } from '../activities/activity-report-modal';
import { ManageParticipantsModal } from '../activities/manage-participants-modal';
import { IncidentDialog } from '../discipline/incident-dialog';
import { EditEvaluationDialog } from '../evaluations/edit-evaluation-dialog';
import { NewEvaluationDialog } from '../evaluations/new-evaluation-dialog';
import { HomeworkDialog } from '../homework/homework-dialog';
import { StaffJournal } from '../journal/staff-journal';
import { CreateObservationModal } from '../observations/create-observation-modal';
import { EditObservationModal } from '../observations/edit-observation-modal';
import type { SendingWindow } from './sending-window';

const LINA = 'Lina Ben Ali';

const CHOIR: Activity = {
  id: 'a1',
  name: 'Chorale',
  description: null,
  category: 'MUSIC',
  scheduledAt: '2026-12-22T09:00:00.000Z',
  durationMin: 60,
  location: null,
  responsibleUserId: null,
  responsibleName: null,
  classId: 'c1',
  className: 'CP-A',
  participantCount: 1,
  report: null,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};
/** Sami sings already. */
const SINGERS = {
  'GET /api/activities/a1/participations': () => [
    { id: 'p2', activityId: 'a1', studentId: 's2', studentName: 'Sami Gharbi' },
  ],
};

const DICTATION: Evaluation = {
  id: 'e1',
  title: 'Dictée 4',
  date: '2026-12-10T00:00:00.000Z',
  maxScore: 10,
  classId: 'c1',
  className: 'CP-A',
  subjectId: 'm1',
  subjectName: 'Arabe',
  subjectEmoji: null,
  gradePeriodId: 't1',
  gradePeriodName: 'Trimestre 1',
  schoolYear: '2026-2027',
  isPeriodClosed: false,
  gradeCount: 0,
};

const PROGRESS: Observation = {
  id: 'o1',
  studentId: 's1',
  studentName: LINA,
  authorId: 'user-SCHOOL_ADMIN',
  authorName: 'Rim Gharbi',
  category: 'LANGAGE',
  title: 'Des progrès',
  content: 'Elle raconte sa journée.',
  observedAt: '2026-12-20T09:00:00.000Z',
  visibleToParent: false,
  batchId: null,
  media: [],
  canChange: true,
};

/** What a teacher writes about the pupils and their work. */
export const CLASSROOM_WINDOWS: SendingWindow[] = [
  {
    file: 'activities/activity-dialog.tsx',
    window: (onClose) => <ActivityDialog onClose={onClose} />,
    typed: { Nom: 'Chorale', Description: 'Chaque mardi.' },
    send: 'Créer',
    sent: 'POST /api/activities',
  },
  {
    file: 'activities/activity-report-modal.tsx',
    window: (onClose) => <ActivityReportModal activity={CHOIR} onClose={onClose} />,
    typed: { Titre: 'Le concert', Résumé: 'Trois chansons.' },
    send: 'Enregistrer',
    sent: 'POST /api/activities/a1/report',
    reads: { 'GET /api/activities/a1/report': () => null },
  },
  {
    file: 'activities/manage-participants-modal.tsx',
    window: (onClose) => <ManageParticipantsModal activity={CHOIR} onClose={onClose} />,
    typed: { 'Ajouter un élève': LINA },
    send: 'Inscrire',
    sent: 'POST /api/activities/a1/participations',
    reads: SINGERS,
  },
  {
    file: 'activities/manage-participants-modal.tsx',
    window: (onClose) => <ManageParticipantsModal activity={CHOIR} onClose={onClose} />,
    typed: { "Jour de l'appel": '2026-12-21' },
    send: 'Inscrire les présents',
    sent: 'POST /api/activities/a1/participations/fill-from-attendance',
    reads: SINGERS,
  },
  {
    file: 'activities/manage-participants-modal.tsx',
    window: (onClose) => <ManageParticipantsModal activity={CHOIR} onClose={onClose} />,
    send: 'Retirer : Sami Gharbi',
    sent: 'DELETE /api/activities/a1/participations/s2',
    reads: SINGERS,
  },
  {
    file: 'discipline/incident-dialog.tsx',
    window: (onClose) => <IncidentDialog onClose={onClose} />,
    typed: { Élève: LINA, Description: 'Une dispute dans la cour.' },
    send: 'Signaler',
    sent: 'POST /api/discipline',
  },
  {
    file: 'evaluations/edit-evaluation-dialog.tsx',
    window: (onClose) => <EditEvaluationDialog evaluation={DICTATION} onClose={onClose} />,
    typed: { Titre: 'Dictée 5' },
    send: 'Enregistrer',
    sent: 'PATCH /api/evaluations/e1',
  },
  {
    file: 'evaluations/new-evaluation-dialog.tsx',
    window: (onClose) => <NewEvaluationDialog onClose={onClose} />,
    typed: { Classe: 'CP-A', Matière: 'Arabe', Titre: 'Dictée 5' },
    send: 'Créer',
    sent: 'POST /api/evaluations',
  },
  {
    file: 'homework/homework-dialog.tsx',
    window: (onClose) => <HomeworkDialog onClose={onClose} />,
    typed: { Classe: 'CP-A', Titre: 'Exercices', Consigne: 'Page 42.' },
    send: 'Créer',
    sent: 'POST /api/homework',
  },
  {
    file: 'journal/staff-journal.tsx',
    window: () => <StaffJournal />,
    opener: 'Ajouter une entrée',
    typed: { Élève: LINA, 'Mot du jour': 'Une belle journée.' },
    send: 'Enregistrer',
    sent: 'POST /api/journal',
  },
  {
    file: 'observations/create-observation-modal.tsx',
    window: (onClose) => <CreateObservationModal onClose={onClose} />,
    typed: { Élève: LINA, Titre: 'Des progrès', Observation: 'Elle raconte sa journée.' },
    send: 'Créer',
    sent: 'POST /api/observations',
  },
  {
    file: 'observations/edit-observation-modal.tsx',
    window: (onClose) => <EditObservationModal observation={PROGRESS} onClose={onClose} />,
    typed: { Titre: 'De grands progrès' },
    send: 'Enregistrer',
    sent: 'PATCH /api/observations/o1',
  },
];
