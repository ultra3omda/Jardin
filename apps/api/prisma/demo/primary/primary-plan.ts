/** Who lives in the demo primary school. Every name is invented. */
import { TenantType, UserRole } from '@prisma/client';

import type { FamilyPlan, SchoolPlan } from '../demo-school';

type ClassKey = 'cpa' | 'ce1b' | 'ce2a';
type Child = FamilyPlan['children'][number];

const girl = (firstName: string, classKey: ClassKey): Child => ({ firstName, sex: 'F', classKey });
const boy = (firstName: string, classKey: ClassKey): Child => ({ firstName, sex: 'M', classKey });

const FAMILIES: FamilyPlan[] = [
  {
    lastName: 'Ben Ali',
    mother: 'Salma',
    father: 'Mourad',
    children: [girl('Lina', 'cpa'), boy('Karim', 'ce2a')],
  },
  { lastName: 'Mansour', mother: 'Mouna', children: [boy('Yacine', 'cpa')] },
  {
    lastName: 'Trabelsi',
    mother: 'Sonia',
    father: 'Hichem',
    children: [girl('Maya', 'cpa'), boy('Tarek', 'ce2a')],
  },
  { lastName: 'Hadj', mother: 'Leila', children: [boy('Adam', 'cpa')] },
  { lastName: 'Belhaj', mother: 'Faten', children: [girl('Sara', 'cpa')] },
  { lastName: 'Riahi', mother: 'Rania', children: [boy('Anis', 'cpa'), boy('Walid', 'ce2a')] },
  { lastName: 'Khaldi', mother: 'Sawsen', children: [girl('Nour', 'cpa'), girl('Ines', 'ce2a')] },
  {
    lastName: 'Bouaziz',
    mother: 'Ibtissem',
    father: 'Kamel',
    children: [girl('Inès', 'cpa'), girl('Lilia', 'ce2a')],
  },
  { lastName: 'Mejri', mother: 'Hayet', children: [boy('Rayan', 'cpa'), girl('Mariem', 'ce2a')] },
  { lastName: 'Hammami', mother: 'Najet', children: [girl('Aya', 'cpa'), girl('Nadia', 'ce2a')] },
  { lastName: 'Lassoued', mother: 'Olfa', children: [boy('Wassim', 'cpa'), boy('Aziz', 'ce2a')] },
  { lastName: 'Saidi', mother: 'Wafa', children: [girl('Yasmine', 'cpa'), boy('Hatem', 'ce2a')] },
  {
    lastName: 'Chaabane',
    mother: 'Sabrine',
    children: [boy('Mehdi', 'cpa'), girl('Habiba', 'ce2a')],
  },
  { lastName: 'Karoui', mother: 'Imen', children: [girl('Sirine', 'cpa'), boy('Bilel', 'ce2a')] },
  { lastName: 'Jbeli', mother: 'Dorra', children: [boy('Hamza', 'cpa'), girl('Donia', 'ce2a')] },
  { lastName: 'Ben Hassine', mother: 'Amel', children: [boy('Skander', 'ce2a')] },
  { lastName: 'Gharbi', mother: 'Hela', children: [boy('Iheb', 'ce1b')] },
  { lastName: 'Sassi', mother: 'Olfa', children: [girl('Emna', 'ce1b')] },
  { lastName: 'Ayari', mother: 'Samia', children: [boy('Mohamed', 'ce1b')] },
  { lastName: 'Jelassi', mother: 'Houda', children: [girl('Amani', 'ce1b')] },
  { lastName: 'Nasri', mother: 'Meriem', children: [boy('Oussama', 'ce1b')] },
  { lastName: 'Brahim', mother: 'Asma', children: [girl('Farah', 'ce1b')] },
  { lastName: 'Ouni', mother: 'Latifa', children: [boy('Bilel', 'ce1b')] },
  { lastName: 'Ferchichi', mother: 'Nadia', children: [girl('Asma', 'ce1b')] },
  { lastName: 'Baccouche', mother: 'Rim', children: [boy('Chedi', 'ce1b')] },
  { lastName: 'Sghaier', mother: 'Sihem', children: [girl('Maram', 'ce1b')] },
  { lastName: 'Toumi', mother: 'Basma', children: [boy('Slim', 'ce1b')] },
  { lastName: 'Guesmi', mother: 'Jamila', children: [girl('Khaoula', 'ce1b')] },
  { lastName: 'Khelil', mother: 'Henda', children: [boy('Montassar', 'ce1b')] },
  { lastName: 'Aouadi', mother: 'Raja', children: [girl('Bochra', 'ce1b')] },
  {
    lastName: 'Dridi',
    mother: 'Saoussen',
    hasNoEmail: true,
    children: [boy('Aymen', 'ce1b')],
  },
  { lastName: 'Largueche', mother: 'Monia', children: [girl('Salima', 'ce1b')] },
];

export const PRIMARY_PLAN: SchoolPlan = {
  type: TenantType.PRIMARY_SCHOOL,
  classes: [
    { key: 'cpa', name: 'CP-A', level: 'CP', room: 'Salle 1', teacher: 'prof' },
    { key: 'ce1b', name: 'CE1-B', level: 'CE1', room: 'Salle 2', teacher: 'prof.math' },
    { key: 'ce2a', name: 'CE2-A', level: 'CE2', room: 'Salle 3', teacher: 'prof.fr' },
  ],
  team: [
    { key: 'prof.math', firstName: 'Nabil', lastName: 'Gharbi', role: UserRole.TEACHER },
    { key: 'prof.fr', firstName: 'Rim', lastName: 'Cherif', role: UserRole.TEACHER },
    { key: 'prof.sci', firstName: 'Hédi', lastName: 'Brahmi', role: UserRole.TEACHER },
    { key: 'prof.ar', firstName: 'Mouna', lastName: 'Ayadi', role: UserRole.TEACHER },
    { key: 'infirmerie', firstName: 'Ahlem', lastName: 'Rezgui', role: UserRole.STAFF },
  ],
  families: FAMILIES,
};
