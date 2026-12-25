import { AssignTeacherSheet } from '@/components/classes/assign-teacher-sheet';
import { NewClassSheet } from '@/components/classes/new-class-sheet';
import { ScheduleEditorSheet } from '@/components/classes/schedule-editor-sheet';
import { HealthRecordSheet } from '@/components/health/health-record-sheet';
import { ActivitySheet } from '@/components/school-life/activity-sheet';
import { GroupJournalSheet } from '@/components/school-life/group-journal-sheet';
import { IncidentSheet } from '@/components/school-life/incident-sheet';
import { JournalComposer } from '@/components/school-life/journal-composer';
import { SubjectSheet } from '@/components/subjects/subject-sheet';
import type { Activity } from '@/lib/api/activities';
import { CP_A, type SendingSheet } from './sending-sheet';
import { pageOf } from './staff-file';

const DAY = '2026-12-23';
const nothing = () => undefined;

/** Of the day before, without anybody enrolled yet. */
const WORKSHOP: Activity = {
  id: 'workshop',
  name: 'Atelier peinture',
  description: null,
  category: 'ART',
  scheduledAt: '2026-12-22T09:00:00.000Z',
  durationMin: 45,
  location: null,
  responsibleName: null,
  classId: CP_A.id,
  className: CP_A.name,
  participantCount: 0,
  report: null,
};

const ROLL_CALL = {
  classId: CP_A.id,
  className: CP_A.name,
  date: DAY,
  lastSaved: null,
  lines: [
    { studentId: 'lina', firstName: 'Lina', lastName: 'Ben Ali', status: 'PRESENT', notes: null },
  ],
};

/** What is written about a class and its pupils. */
export const CLASSROOM_SHEETS: SendingSheet[] = [
  {
    file: 'classes/assign-teacher-sheet.tsx',
    sheet: (onClose) => <AssignTeacherSheet schoolClass={CP_A} onClose={onClose} />,
    typed: { Enseignant: 'Sonia Ayari' },
    send: 'Affecter',
    sent: 'POST /api/classes/cp/teachers',
  },
  {
    file: 'classes/new-class-sheet.tsx',
    sheet: (onClose) => <NewClassSheet onClose={onClose} onCreated={nothing} />,
    typed: { Nom: 'CP-B', Niveau: 'CP' },
    send: 'Créer',
    sent: 'POST /api/classes',
  },
  {
    file: 'classes/schedule-editor-sheet.tsx',
    sheet: (onClose) => <ScheduleEditorSheet schoolClass={CP_A} onClose={onClose} />,
    typed: { Début: '10:00', Fin: '11:00', Matière: 'Arabe' },
    send: 'Ajouter le créneau',
    sent: 'POST /api/classes/cp/timeslots',
    reads: { 'GET /api/classes/cp': () => ({ ...CP_A, teachers: [], timeSlots: [] }) },
  },
  {
    file: 'health/health-record-sheet.tsx',
    sheet: (onClose) => <HealthRecordSheet record={null} onClose={onClose} />,
    typed: { Élève: 'Ben Ali Lina', Allergies: 'Arachides' },
    send: 'Enregistrer',
    sent: 'POST /api/health-records',
  },
  {
    file: 'school-life/activity-sheet.tsx',
    sheet: (onClose) => <ActivitySheet onClose={onClose} />,
    typed: { Nom: 'Atelier peinture' },
    send: 'Créer',
    sent: 'POST /api/activities',
  },
  {
    file: 'school-life/activity-sheet.tsx',
    sheet: (onClose) => <ActivitySheet activity={WORKSHOP} onClose={onClose} />,
    typed: { "Jour de l'appel": '2026-12-21' },
    send: 'Inscrire les présents',
    sent: 'POST /api/activities/workshop/participations/fill-from-attendance',
  },
  {
    file: 'school-life/group-journal-sheet.tsx',
    sheet: (onClose) => <GroupJournalSheet classId={CP_A.id} day={DAY} onClose={onClose} />,
    opener: 'Lina Ben Ali. Rien de noté',
    typed: { 'Activités : Lina Ben Ali': 'Peinture' },
    send: 'Enregistrer le journal',
    sent: 'POST /api/journal/bulk',
    reads: { 'GET /api/attendance/sheet': () => ROLL_CALL, 'GET /api/journal': () => pageOf() },
  },
  {
    file: 'school-life/incident-sheet.tsx',
    sheet: (onClose) => <IncidentSheet onClose={onClose} />,
    typed: { Élève: 'Ben Ali Lina', Description: 'Dispute dans la cour.' },
    send: 'Signaler',
    sent: 'POST /api/discipline',
  },
  {
    file: 'school-life/journal-composer.tsx',
    sheet: (onClose) => <JournalComposer visible day={DAY} onClose={onClose} />,
    typed: { Élève: 'Ben Ali Lina', 'Mot du jour': 'Une belle journée.' },
    send: 'Enregistrer',
    sent: 'POST /api/journal',
    reads: { 'GET /api/journal': () => pageOf() },
  },
  {
    file: 'subjects/subject-sheet.tsx',
    sheet: (onClose) => <SubjectSheet subject={null} onClose={onClose} />,
    typed: { Nom: 'Musique' },
    send: 'Créer',
    sent: 'POST /api/subjects',
  },
];
