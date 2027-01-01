/** Canteen, infirmary, bus, gate and team of the kindergarten. */
import type { DemoSchool } from '../demo-school';
import { mergeRows, type SchoolRows } from '../school-rows';
import { canteenRows, type CanteenPlan } from '../shared/canteen';
import { healthRows, type HealthPlan } from '../shared/health';
import { securityRows } from '../shared/security';
import { staffRows, type EmployeePlan, type LeavePlan } from '../shared/staff';
import { transportRows, type RoutePlan } from '../shared/transport';

const ADAM = 'Adam Zouari';

const CANTEEN: CanteenPlan = {
  share: 100,
  diets: [
    { pupil: ADAM, allergies: 'Fruits à coque', notes: 'Une orange à la place des amandes.' },
    { pupil: 'Eya Cherni', regime: 'VEGETARIAN' },
    { pupil: 'Hedi Mansour', regime: 'OTHER', allergies: 'Lait', notes: 'Yaourt au soja.' },
  ],
};

const HEALTH: HealthPlan = {
  nurse: 'staff',
  records: [
    {
      pupil: ADAM,
      bloodType: 'A+',
      allergies: 'Fruits à coque',
    },
    {
      pupil: 'Hedi Mansour',
      bloodType: 'O+',
      allergies: 'Lait',
      dietaryRestrictions: 'Sans lait de vache',
    },
    {
      pupil: 'Nour Bouazizi',
      bloodType: 'B+',
      chronicConditions: 'Eczéma, crème dans son sac',
    },
  ],
  vaccines: [
    { pupil: ADAM, vaccineName: 'Rougeole et rubéole', daysAgo: 60, nextInDays: 300 },
    { pupil: 'Aziz Gharbi', vaccineName: 'Rougeole et rubéole', daysAgo: 60 },
    { pupil: 'Sami Ben Romdhane', vaccineName: 'DTP, rappel', daysAgo: 38, nextInDays: 28 },
    { pupil: 'Farah Nasri', vaccineName: 'DTP, rappel', daysAgo: 38 },
  ],
  visits: [
    {
      key: 'bump',
      pupil: ADAM,
      daysAgo: 1,
      at: '10:20',
      reason: 'Petite bosse au front en jouant dans la cour',
      treatment: 'Une compresse froide, puis surveillance pendant une demi-heure',
      outcome: 'RETURNED_TO_CLASS',
    },
    {
      key: 'fever',
      pupil: 'Mariem Brahmi',
      daysAgo: 4,
      at: '13:40',
      reason: 'Fièvre après la sieste',
      treatment: 'De l’eau et du repos, sa mère est venue la chercher',
      temperature: 38.4,
      outcome: 'SENT_HOME',
    },
  ],
};

const ROUTES: RoutePlan[] = [
  {
    key: 'soukra',
    name: 'Minibus La Soukra',
    driverName: 'Khaled Zribi',
    departureTime: '07:30',
    returnTime: '16:10',
    capacity: 12,
    stops: [
      { name: 'La Soukra, place du marché', pickupTime: '07:30' },
      { name: 'Chotrana', pickupTime: '07:38' },
      { name: 'Cité Ennasr', pickupTime: '07:50' },
    ],
    riders: { [ADAM]: 1, 'Maryam Trabelsi': 0, 'Eya Cherni': 0, 'Aymen Saadaoui': 2 },
    oneWay: { 'Eya Cherni': 'EVENING' },
  },
];

const TEAM: EmployeePlan[] = [
  {
    key: 'anim',
    type: 'CDI',
    salary: '1280.000',
    weeklyHours: 36,
    yearsHere: 5,
    startedAt: '1150.000',
    jobTitle: 'Responsable de groupe',
    category: 'Catégorie 5',
    children: 1,
  },
  {
    key: 'educ',
    type: 'CDD',
    fixedTermReason: 'REPLACEMENT',
    salary: '1190.500',
    weeklyHours: 36,
    yearsHere: 1,
    jobTitle: 'Responsable de groupe',
    category: 'Catégorie 4',
    awaitsPapers: true,
  },
  {
    key: 'staff',
    type: 'CDI',
    salary: '980.000',
    weeklyHours: 40,
    yearsHere: 3,
    jobTitle: 'Secrétaire',
    category: 'Catégorie 3',
  },
  {
    key: 'cuisine',
    type: 'TEMPS_PARTIEL',
    salary: '640.000',
    weeklyHours: 24,
    yearsHere: 2,
    jobTitle: 'Cuisinière',
    category: 'Catégorie 2',
  },
];

const LEAVES: LeavePlan[] = [
  { employee: 'anim', type: 'PAID', from: 6, to: 7, reason: 'Fiançailles de mon frère' },
  {
    employee: 'anim',
    type: 'SICK',
    from: -9,
    to: -9,
    reason: 'Rendez-vous médical',
    answer: { isApproved: true },
  },
  { employee: 'staff', type: 'PAID', from: 8, to: 8, reason: 'Démarches administratives' },
  {
    employee: 'cuisine',
    type: 'PAID',
    from: 2,
    to: 4,
    reason: 'Visite à ma famille',
    answer: {
      isApproved: false,
      note: 'Personne ne peut remplacer cette semaine-là. En reparler.',
    },
  },
];

export function nurseryServiceRows(school: DemoSchool): SchoolRows {
  return mergeRows(
    canteenRows(school, CANTEEN),
    healthRows(school, HEALTH),
    transportRows(school, ROUTES),
    securityRows(school),
    staffRows(school, TEAM, LEAVES),
  );
}
