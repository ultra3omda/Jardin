import { refuse } from '@/lib/api/__tests__/fake-school-api';

/** The appointments of a school where everything is written in Arabic. */
const slot = (id: string, staffRole: string, day = '2099-01-04') => ({
  id,
  staffUserId: `user-${staffRole}`,
  staffName: 'سامي الغربي',
  staffRole,
  startsAt: `${day}T14:00:00.000Z`,
  endsAt: `${day}T14:20:00.000Z`,
  isBooked: false,
});

const appointment = (id: string, status: string, day?: string) => ({
  id,
  status,
  slotId: 's1',
  slot: slot('s1', 'TEACHER', day),
  typeId: 'type1',
  typeName: 'متابعة الدراسة',
  parentUserId: 'nadia',
  parentName: 'نادية بن علي',
  studentId: 'lina',
  studentName: 'لينا بن علي',
  note: 'تخشى لينا الامتحانات، ونريد أن نتحدّث عن ذلك مع معلّمها. '.repeat(8),
  createdAt: '2026-10-20T08:00:00.000Z',
});

const STATUSES = ['REQUESTED', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'];
const appointments = (day?: string) =>
  STATUSES.map((status) => appointment(`a-${status}`, status, day));
const page = (items: unknown[]) => ({ items, total: 60, page: 1, pageSize: 25 });

/** It answers to nothing that is sent. */
const readOnly = (answer: () => unknown) => (_url: URL, init?: RequestInit) =>
  init?.method === 'POST' ? refuse(409, { code: 'SLOT_OVERLAP' }) : answer();

export const ARABIC_AGENDA = {
  '/api/appointments': readOnly(() => page(appointments())),
  '/api/appointments/past': () => page(appointments('2020-01-06')),
  '/api/appointments/mine': () => [...appointments(), ...appointments('2020-01-06')],
  '/api/appointments/slots': readOnly(() => [
    slot('s1', 'TEACHER'),
    slot('s2', 'SCHOOL_ADMIN'),
    slot('s3', 'STAFF', '2099-01-05'),
  ]),
  '/api/appointments/types': readOnly(() => [
    { id: 'type1', name: 'متابعة الدراسة', durationMin: 20 },
  ]),
  '/api/appointments/staff': () =>
    ['TEACHER', 'SCHOOL_ADMIN', 'STAFF'].map((role) => ({
      id: `user-${role}`,
      firstName: 'سامي',
      lastName: 'الغربي',
      role,
    })),
  '/api/students/my-children': () => [{ id: 'lina', firstName: 'لينا', lastName: 'بن علي' }],
};
