import { vi } from 'vitest';

import { AssignmentsSection } from '@/components/transport/assignments-section';
import type { BusRoute, TransportAssignment } from '@/lib/api/transport';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { openFromMenu, openWindow, sendAsItIs } from '@/lib/test-utils/without-words';
import { DIRECTIONS } from '@/lib/validation/transport.schemas';

import TransportPage from '../page';

// The tab that is shown is in the address.
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const NORTH: BusRoute = {
  id: 'r1',
  name: 'الخط الشمالي',
  driverName: 'رشيد الحمامي',
  driverPhone: '+216 20 000 000',
  vehiclePlate: '247 تونس',
  departureTime: '07:15',
  returnTime: '16:30',
  status: 'ACTIVE',
  capacity: 30,
  stops: [{ id: 'st1', name: 'أريانة', order: 0, pickupTime: '07:20' }],
  assignmentCount: 12,
  createdAt: '',
  updatedAt: '',
};
const SOUTH: BusRoute = {
  ...NORTH,
  id: 'r2',
  name: 'الخط الجنوبي',
  driverName: null,
  vehiclePlate: null,
  returnTime: null,
  status: 'INACTIVE',
  stops: [],
  assignmentCount: 0,
};
const SEAT: TransportAssignment = {
  id: 'a1',
  studentId: 's1',
  studentName: 'لينا بن علي',
  routeId: 'r1',
  routeName: 'الخط الشمالي',
  stopId: 'st1',
  stopName: 'أريانة',
  direction: 'BOTH',
  createdAt: '',
};
const seats = DIRECTIONS.map((direction) => ({ ...SEAT, id: direction, direction }));

const staff = {
  role: 'STAFF',
  routes: {
    '/api/bus-routes': () => ({ items: [NORTH, SOUTH], total: 2 }),
    '/api/transport-assignments': () => ({ items: seats, total: 40 }),
  },
} as const;
const lines = { ...staff, page: () => <TransportPage /> };
const assignments = { ...staff, page: () => <AssignmentsSection canManage /> };

readsInArabic('A line with pupils, about to be removed', {
  ...lines,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A line without anybody, about to be removed', {
  ...lines,
  open: async (user) => openFromMenu(user, -1, 1),
});

readsInArabic('A stop about to be removed', {
  ...lines,
  open: async (user) => openWindow(user, 2),
});

readsInArabic('A stop to add, sent without anything', {
  ...lines,
  open: async (user) => sendAsItIs(user, await openWindow(user, 3)),
});

readsInArabic('A line being corrected', {
  ...lines,
  open: async (user) => openFromMenu(user, 0),
});

readsInArabic('A line, sent without anything', {
  ...lines,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The seats of the pupils, one about to be removed', {
  ...assignments,
  open: async (user) => openFromMenu(user, -1),
});

readsInArabic('A seat to give, sent without anything', {
  ...assignments,
  open: async (user) => sendAsItIs(user, await openWindow(user, 0)),
});

readsInArabic('The transport, for a parent', { ...lines, role: 'PARENT' });

readsInArabic('The transport, closed to a teacher', { ...lines, role: 'TEACHER' });
