/** Who lives in the demo kindergarten. Every name is invented. */
import { TenantType, UserRole } from '@prisma/client';

import type { FamilyPlan, SchoolPlan } from '../demo-school';

type GroupKey = 'ps' | 'gs';
type Child = FamilyPlan['children'][number];

const girl = (firstName: string, classKey: GroupKey): Child => ({ firstName, sex: 'F', classKey });
const boy = (firstName: string, classKey: GroupKey): Child => ({ firstName, sex: 'M', classKey });

const FAMILIES: FamilyPlan[] = [
  { lastName: 'Zouari', mother: 'Fatma', father: 'Walid', children: [boy('Adam', 'ps')] },
  { lastName: 'Gharbi', mother: 'Marwa', children: [boy('Aziz', 'ps')] },
  { lastName: 'Trabelsi', mother: 'Ines', children: [girl('Maryam', 'ps')] },
  {
    lastName: 'Khelifi',
    mother: 'Nesrine',
    father: 'Anouar',
    children: [boy('Youssef', 'ps'), boy('Selim', 'gs')],
  },
  { lastName: 'Bouazizi', mother: 'Hajer', children: [girl('Nour', 'ps')] },
  { lastName: 'Slimani', mother: 'Sameh', children: [boy('Rayan', 'ps')] },
  { lastName: 'Jaziri', mother: 'Khadija', children: [girl('Lina', 'ps')] },
  { lastName: 'Ben Romdhane', mother: 'Amina', children: [boy('Sami', 'gs')] },
  { lastName: 'Cherni', mother: 'Wided', children: [girl('Eya', 'gs')] },
  { lastName: 'Mansour', mother: 'Sana', children: [boy('Hedi', 'gs')] },
  { lastName: 'Brahmi', mother: 'Lamia', children: [girl('Mariem', 'gs')] },
  { lastName: 'Saadaoui', mother: 'Rym', children: [boy('Aymen', 'gs')] },
  { lastName: 'Nasri', mother: 'Dalila', hasNoEmail: true, children: [girl('Farah', 'gs')] },
];

export const NURSERY_PLAN: SchoolPlan = {
  type: TenantType.KINDERGARTEN,
  classes: [
    { key: 'ps', name: 'Petite Section', level: 'PS', room: 'Salle des petits', teacher: 'anim' },
    { key: 'gs', name: 'Grande Section', level: 'GS', room: 'Salle des grands', teacher: 'educ' },
  ],
  team: [
    { key: 'educ', firstName: 'Rahma', lastName: 'Dhaoui', role: UserRole.TEACHER },
    {
      key: 'cuisine',
      firstName: 'Zohra',
      lastName: 'Ben Amor',
      role: UserRole.STAFF,
      hasNoAccess: true,
    },
  ],
  families: FAMILIES,
};
