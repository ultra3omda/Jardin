import type { ReactElement } from 'react';

import { MealPlansSection } from '@/components/canteen/meal-plans-section';
import { MenusSection } from '@/components/canteen/menus-section';
import { HealthRecordsSection } from '@/components/health/health-records-section';
import { InfirmaryVisitsSection } from '@/components/health/infirmary-visits-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';
import { DrillsSection } from '@/components/security/drills-section';
import { IncidentsSection } from '@/components/security/incidents-section';
import { VisitorsSection } from '@/components/security/visitors-section';
import { AssignmentsSection } from '@/components/transport/assignments-section';
import { RoutesSection } from '@/components/transport/routes-section';

import { DishesClient } from '../canteen/dishes/dishes-client';
import type { SendingWindow } from './sending-window';

const LINA = { studentId: 's1', studentName: 'Lina Ben Ali' };
const AT = '2026-12-23T08:30:00.000Z';

interface Register {
  file: string;
  page: ReactElement;
  path: string;
  /** A line of the register, to correct. */
  line: Record<string, unknown> & { id: string };
  add: Pick<SendingWindow, 'opener' | 'typed' | 'send'>;
  correct: Record<string, string>;
}

/** The two windows of a register: one adds a line to it, the other corrects one. */
function windowsOf({ file, page, path, line, add, correct }: Register): SendingWindow[] {
  const reads = { [`GET ${path}`]: () => ({ items: [line], total: 1, page: 1, pageSize: 25 }) };
  return [
    { file, window: () => page, reads, ...add, sent: `POST ${path}` },
    {
      file,
      window: () => page,
      reads,
      opener: /^Modifier/,
      typed: correct,
      send: 'Enregistrer',
      sent: `PATCH ${path}/${line.id}`,
    },
  ];
}

const NORTH = {
  id: 'b1',
  name: 'Ligne Nord',
  driverName: null,
  driverPhone: null,
  vehiclePlate: null,
  departureTime: '07:15',
  returnTime: '16:30',
  status: 'ACTIVE',
  capacity: 20,
  stops: [],
  assignmentCount: 0,
};

const REGISTERS: Register[] = [
  {
    file: 'components/canteen/meal-plans-section.tsx',
    page: <MealPlansSection canManage />,
    path: '/api/meal-plans',
    line: { id: 'm1', ...LINA, regime: 'HALAL', allergies: null, active: true, notes: null },
    add: {
      opener: 'Ajouter un régime',
      typed: { Élève: LINA.studentName, Notes: 'Mange peu' },
      send: 'Ajouter',
    },
    correct: { Notes: 'Mange peu' },
  },
  {
    file: 'components/canteen/menus-section.tsx',
    page: <MenusSection canManage />,
    path: '/api/canteen-menus',
    line: { id: 'j1', date: '2026-12-24', main: 'Couscous', dishes: [], allergens: [] },
    add: {
      opener: 'Ajouter un menu',
      typed: { Date: '2026-12-28', Dessert: 'Fruit' },
      send: 'Ajouter',
    },
    correct: { Dessert: 'Fruit' },
  },
  {
    file: 'components/health/health-records-section.tsx',
    page: <HealthRecordsSection canManage />,
    path: '/api/health-records',
    line: { id: 'h1', ...LINA, allergies: null, bloodType: 'O+', doctorName: 'Dr Ayari' },
    add: {
      opener: 'Nouveau dossier',
      typed: { Élève: LINA.studentName, Allergies: 'Arachides' },
      send: 'Créer',
    },
    correct: { 'Téléphone du médecin': '+216 70 000 001' },
  },
  {
    file: 'components/health/infirmary-visits-section.tsx',
    page: <InfirmaryVisitsSection canManage />,
    path: '/api/infirmary-visits',
    line: { id: 'v1', ...LINA, visitedAt: AT, reason: 'Fièvre', outcome: 'SENT_HOME' },
    add: {
      opener: 'Nouveau passage',
      typed: { Élève: LINA.studentName, 'Date et heure': '2026-12-23T10:00', Motif: 'Fièvre' },
      send: 'Enregistrer',
    },
    correct: { 'Soin apporté': 'Paracétamol' },
  },
  {
    file: 'components/health/vaccinations-section.tsx',
    page: <VaccinationsSection canManage />,
    path: '/api/vaccinations',
    line: { id: 'x1', ...LINA, vaccineName: 'DTP', administeredAt: '2026-01-05', notes: null },
    add: {
      opener: 'Ajouter une vaccination',
      typed: { Élève: LINA.studentName, Vaccin: 'DTP', "Date d'administration": '2026-12-01' },
      send: 'Ajouter',
    },
    correct: { 'Prochain rappel': '2027-01-05' },
  },
  {
    file: 'components/security/drills-section.tsx',
    page: <DrillsSection />,
    path: '/api/safety-drills',
    line: { id: 'd1', type: 'FIRE', conductedAt: AT, durationMin: 12, notes: null },
    add: {
      opener: 'Nouvel exercice',
      typed: { 'Date et heure': '2026-12-23T10:00', Notes: 'Tout le monde est sorti.' },
      send: 'Enregistrer',
    },
    correct: { Notes: 'Tout le monde est sorti.' },
  },
  {
    file: 'components/security/incidents-section.tsx',
    page: <IncidentsSection />,
    path: '/api/security-incidents',
    line: {
      id: 'i1',
      type: 'THEFT',
      severity: 'LOW',
      location: null,
      occurredAt: AT,
      description: 'Un vélo a disparu.',
      status: 'OPEN',
    },
    add: {
      opener: 'Signaler un incident',
      typed: { 'Date et heure': '2026-12-23T10:00', Description: 'Un vélo a disparu.' },
      send: 'Signaler',
    },
    correct: { Lieu: 'Cour' },
  },
  {
    file: 'components/security/visitors-section.tsx',
    page: <VisitorsSection />,
    path: '/api/visitor-logs',
    line: { id: 'p1', visitorName: 'Mme Gharbi', reason: null, checkInAt: AT, badgeNumber: null },
    add: {
      opener: 'Nouveau visiteur',
      typed: { Visiteur: 'Mme Gharbi', Entrée: '2026-12-23T10:00' },
      send: 'Enregistrer',
    },
    correct: { Badge: '12' },
  },
  {
    file: 'components/transport/routes-section.tsx',
    page: <RoutesSection canManage />,
    path: '/api/bus-routes',
    line: NORTH,
    add: {
      opener: 'Nouvelle ligne',
      typed: { 'Nom de la ligne': 'Ligne Sud', Départ: '07:00' },
      send: 'Créer',
    },
    correct: { 'Téléphone du chauffeur': '+216 20 000 003' },
  },
];

const lines = { 'GET /api/bus-routes': () => ({ items: [NORTH], total: 1 }) };

/** The registers of the school: what is written in them, line by line. */
export const REGISTER_WINDOWS: SendingWindow[] = [
  ...REGISTERS.flatMap(windowsOf),
  {
    file: 'canteen/dishes/create-dish-modal.tsx',
    window: () => <DishesClient />,
    // The catalogue is empty: its page shows the one button that fills it.
    opener: 'Créer le premier plat',
    typed: { 'Nom du plat': 'Couscous royal' },
    send: 'Créer le plat',
    sent: 'POST /api/canteen/dishes',
  },
  {
    file: 'canteen/dishes/create-dish-modal.tsx',
    window: () => <DishesClient />,
    opener: 'Modifier : Couscous',
    typed: { 'Nom du plat': 'Couscous royal' },
    send: 'Enregistrer',
    sent: 'PATCH /api/canteen/dishes/d1',
    reads: {
      'GET /api/canteen/dishes': () => [
        { id: 'd1', name: 'Couscous', ingredients: [], allergens: [], active: true },
      ],
    },
  },
  {
    file: 'components/transport/add-stop-dialog.tsx',
    window: () => <RoutesSection canManage />,
    opener: 'Ajouter un arrêt : Ligne Nord',
    typed: { "Nom de l'arrêt": 'Ariana Centre', 'Heure de passage': '07:40' },
    send: 'Ajouter',
    sent: 'POST /api/bus-routes/b1/stops',
    reads: lines,
  },
  {
    file: 'components/transport/assignments-section.tsx',
    window: () => <AssignmentsSection canManage />,
    opener: 'Affecter un élève',
    typed: { Élève: LINA.studentName, Ligne: 'Ligne Nord' },
    send: 'Affecter',
    sent: 'POST /api/transport-assignments',
    reads: {
      ...lines,
      'GET /api/transport-assignments': () => ({
        items: [{ id: 'p1', ...LINA, routeId: 'b1', routeName: 'Ligne Nord', direction: 'BOTH' }],
        total: 1,
      }),
    },
  },
];
