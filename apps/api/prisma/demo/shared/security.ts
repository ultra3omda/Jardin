/** Visitors at the gate, small incidents and safety drills. */
import type { DrillType, SecurityIncidentType, SecuritySeverity } from '@prisma/client';

import { addDays, instantAt, openDay } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import type { SchoolRows } from '../school-rows';

interface IncidentPlan {
  key: string;
  type: SecurityIncidentType;
  severity: SecuritySeverity;
  location: string;
  daysAgo: number;
  at: string;
  description: string;
  settled?: { daysAgo: number; note: string };
}

const INCIDENTS: IncidentPlan[] = [
  {
    key: 'gate',
    type: 'OTHER',
    severity: 'LOW',
    location: 'Portail',
    daysAgo: 8,
    at: '16:10',
    description: 'Le portail est resté entrouvert après la sortie.',
    settled: { daysAgo: 7, note: 'Le ferme-porte a été réglé, un adulte ferme après le dernier.' },
  },
  {
    key: 'slab',
    type: 'INJURY',
    severity: 'MEDIUM',
    location: 'Cour',
    daysAgo: 2,
    at: '10:05',
    description: 'Un enfant a trébuché sur une dalle descellée. L’endroit est balisé.',
  },
  {
    key: 'bicycle',
    type: 'THEFT',
    severity: 'LOW',
    location: 'Garage à vélos',
    daysAgo: 5,
    at: '15:50',
    description: 'Un casque de vélo n’a pas été retrouvé à la sortie.',
    settled: { daysAgo: 4, note: 'Retrouvé au vestiaire et rendu à la famille.' },
  },
];

const VISITORS = [
  {
    name: 'Moncef Jaouadi',
    reason: 'Livraison de fournitures',
    daysAgo: 1,
    from: '09:15',
    to: '09:40',
  },
  {
    name: 'Adel Fourati',
    reason: 'Contrôle des extincteurs',
    daysAgo: 2,
    from: '10:30',
    to: '11:45',
  },
  {
    name: 'Olfa Mzoughi',
    reason: 'Visite avant inscription',
    daysAgo: 3,
    from: '14:00',
    to: '14:50',
  },
  {
    name: 'Ridha Kchouk',
    reason: 'Réparation de la photocopieuse',
    daysAgo: 5,
    from: '08:40',
    to: '10:10',
  },
];

interface DrillPlan {
  type: DrillType;
  daysAgo: number;
  durationMin: number;
  notes: string;
}

const DRILLS: DrillPlan[] = [
  {
    type: 'FIRE',
    daysAgo: 18,
    durationMin: 12,
    notes: 'Tout le monde dehors en 3 minutes, les listes d’appel ont été vérifiées.',
  },
  {
    type: 'EARTHQUAKE',
    daysAgo: 67,
    durationMin: 15,
    notes: 'Les enfants connaissent le geste. À refaire avec les nouveaux.',
  },
];

const SETTLED_AT = '17:00';

export function securityRows(school: DemoSchool): SchoolRows {
  const { pastDays, today } = school.clock;
  const staffId = school.accountId('staff');
  return {
    SecurityIncident: INCIDENTS.map(({ key, daysAgo, at, settled, ...facts }) => ({
      id: school.rowId('security', key),
      ...facts,
      occurredAt: instantAt(pastDays[daysAgo - 1], at),
      reportedById: staffId,
      createdAt: instantAt(pastDays[daysAgo - 1], at),
      ...(settled
        ? {
            status: 'RESOLVED' as const,
            resolutionNote: settled.note,
            resolvedAt: instantAt(pastDays[settled.daysAgo - 1], SETTLED_AT),
            resolvedById: school.accountId('admin'),
          }
        : {}),
    })),
    VisitorLog: VISITORS.map(({ name, reason, daysAgo, from, to }, i) => ({
      id: school.rowId('visitor', name),
      visitorName: name,
      reason,
      checkInAt: instantAt(pastDays[daysAgo - 1], from),
      checkOutAt: instantAt(pastDays[daysAgo - 1], to),
      badgeNumber: `V-0${i + 1}`,
      recordedById: staffId,
    })),
    SafetyDrill: DRILLS.map(({ type, daysAgo, ...facts }) => ({
      id: school.rowId('drill', type),
      type,
      ...facts,
      conductedAt: instantAt(openDay(addDays(today, -daysAgo), -1), '10:00'),
      recordedById: staffId,
    })),
  };
}
