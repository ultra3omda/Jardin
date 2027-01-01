/** Canteen, infirmary, buses, gate and team of the primary school. */
import type { DemoSchool } from '../demo-school';
import { mergeRows, type SchoolRows } from '../school-rows';
import { canteenRows, type CanteenPlan } from '../shared/canteen';
import { healthRows, type HealthPlan } from '../shared/health';
import { securityRows } from '../shared/security';
import { staffRows, type EmployeePlan, type LeavePlan } from '../shared/staff';
import { transportRows, type RoutePlan } from '../shared/transport';

const LINA = 'Lina Ben Ali';
const KARIM = 'Karim Ben Ali';

const CANTEEN: CanteenPlan = {
  share: 45,
  diets: [
    { pupil: LINA, allergies: 'Fruits à coque', notes: 'Boîte à son nom les jours d’amandes.' },
    { pupil: KARIM },
    { pupil: 'Aya Hammami', regime: 'OTHER', allergies: 'Gluten', notes: 'Pain sans gluten.' },
    { pupil: 'Emna Sassi', regime: 'VEGETARIAN' },
  ],
};

const HEALTH: HealthPlan = {
  nurse: 'infirmerie',
  records: [
    {
      pupil: LINA,
      bloodType: 'O+',
      allergies: 'Fruits à coque',
    },
    {
      pupil: KARIM,
      bloodType: 'A+',
      chronicConditions: 'Asthme léger',
      medications: 'Inhalateur dans la trousse de l’infirmerie',
    },
    {
      pupil: 'Aya Hammami',
      bloodType: 'B+',
      allergies: 'Gluten',
      dietaryRestrictions: 'Menu sans gluten',
    },
    {
      pupil: 'Tarek Trabelsi',
      bloodType: 'O-',
      chronicConditions: 'Porte des lunettes, à garder pendant le sport',
    },
  ],
  vaccines: [
    { pupil: LINA, vaccineName: 'DTP, rappel des 6 ans', daysAgo: 45 },
    { pupil: KARIM, vaccineName: 'Rougeole et rubéole, rappel', daysAgo: 52, nextInDays: 320 },
    { pupil: 'Yacine Mansour', vaccineName: 'DTP, rappel des 6 ans', daysAgo: 45 },
    { pupil: 'Aya Hammami', vaccineName: 'DTP, rappel des 6 ans', daysAgo: 45 },
    { pupil: 'Emna Sassi', vaccineName: 'Hépatite B, dernière dose', daysAgo: 80, nextInDays: 25 },
  ],
  visits: [
    {
      key: 'breath',
      pupil: KARIM,
      daysAgo: 2,
      at: '14:50',
      reason: 'Gêne pour respirer après la course',
      treatment: 'Une bouffée de son inhalateur et dix minutes au calme',
      outcome: 'RETURNED_TO_CLASS',
    },
    {
      key: 'knee',
      pupil: 'Mehdi Chaabane',
      daysAgo: 1,
      at: '10:10',
      reason: 'Genou écorché à la récréation',
      treatment: 'Nettoyé et pansé',
      outcome: 'RETURNED_TO_CLASS',
    },
    {
      key: 'fever',
      pupil: 'Farah Brahim',
      daysAgo: 5,
      at: '11:30',
      reason: 'Fièvre et mal de tête',
      treatment: 'Allongée au calme, sa mère est venue la chercher',
      temperature: 38.6,
      outcome: 'SENT_HOME',
    },
  ],
};

const ROUTES: RoutePlan[] = [
  {
    key: 'ariana',
    name: 'Ligne Ariana',
    driverName: 'Rachid Hammouda',
    departureTime: '07:10',
    returnTime: '15:45',
    capacity: 22,
    stops: [
      { name: 'Ariana centre', pickupTime: '07:10' },
      { name: 'Borj Louzir', pickupTime: '07:20' },
      { name: 'La Soukra', pickupTime: '07:30' },
    ],
    riders: {
      [LINA]: 1,
      [KARIM]: 1,
      'Yacine Mansour': 0,
      'Emna Sassi': 0,
      'Hatem Saidi': 2,
      'Yasmine Saidi': 2,
    },
  },
  {
    key: 'marsa',
    name: 'Ligne La Marsa',
    driverName: 'Khaled Zribi',
    departureTime: '07:05',
    returnTime: '15:45',
    capacity: 18,
    stops: [
      { name: 'La Marsa plage', pickupTime: '07:05' },
      { name: 'Sidi Daoud', pickupTime: '07:15' },
      { name: 'L’Aouina', pickupTime: '07:25' },
    ],
    riders: { 'Slim Toumi': 0, 'Maram Sghaier': 0, 'Lilia Bouaziz': 1, 'Inès Bouaziz': 1 },
    oneWay: { 'Slim Toumi': 'MORNING' },
  },
];

const TEAM: EmployeePlan[] = [
  {
    key: 'prof',
    type: 'CDI',
    salary: '1650.000',
    weeklyHours: 30,
    yearsHere: 6,
    jobTitle: 'Professeur des écoles',
    category: 'Catégorie 6',
    children: 2,
  },
  {
    key: 'prof.math',
    type: 'CDI',
    salary: '1720.500',
    weeklyHours: 30,
    yearsHere: 8,
    startedAt: '1580.000',
    jobTitle: 'Professeur de mathématiques',
    category: 'Catégorie 6',
    children: 3,
  },
  {
    key: 'prof.fr',
    type: 'CDI',
    salary: '1680.000',
    weeklyHours: 30,
    yearsHere: 5,
    jobTitle: 'Professeur de français',
    category: 'Catégorie 6',
  },
  {
    key: 'prof.sci',
    type: 'CDD',
    fixedTermReason: 'REPLACEMENT',
    salary: '1420.000',
    weeklyHours: 26,
    yearsHere: 1,
    jobTitle: 'Professeur de sciences',
    category: 'Catégorie 5',
    awaitsPapers: true,
  },
  {
    key: 'prof.ar',
    type: 'CDI',
    salary: '1590.000',
    weeklyHours: 30,
    yearsHere: 3,
    startedAt: '1500.000',
    jobTitle: 'Professeur d’arabe',
    category: 'Catégorie 5',
  },
  {
    key: 'staff',
    type: 'CDI',
    salary: '1150.000',
    weeklyHours: 40,
    yearsHere: 4,
    jobTitle: 'Secrétaire',
    category: 'Catégorie 4',
    children: 1,
  },
  {
    key: 'infirmerie',
    type: 'TEMPS_PARTIEL',
    salary: '780.000',
    weeklyHours: 20,
    yearsHere: 2,
    jobTitle: 'Infirmière',
    category: 'Catégorie 4',
  },
];

const LEAVES: LeavePlan[] = [
  { employee: 'prof', type: 'PAID', from: 6, to: 7, reason: 'Mariage de ma sœur' },
  {
    employee: 'prof',
    type: 'SICK',
    from: -8,
    to: -8,
    reason: 'Rendez-vous médical',
    answer: { isApproved: true },
  },
  {
    employee: 'prof.math',
    type: 'PAID',
    from: 3,
    to: 5,
    reason: 'Voyage en famille',
    answer: { isApproved: false, note: 'Semaine d’évaluations : à reposer le mois prochain.' },
  },
  { employee: 'staff', type: 'PAID', from: 9, to: 10, reason: 'Démarches administratives' },
  {
    employee: 'prof.sci',
    type: 'PAID',
    from: -6,
    to: -5,
    reason: 'Déménagement',
    answer: { isApproved: true, note: 'Bon déménagement !' },
  },
];

export function primaryServiceRows(school: DemoSchool): SchoolRows {
  return mergeRows(
    canteenRows(school, CANTEEN),
    healthRows(school, HEALTH),
    transportRows(school, ROUTES),
    securityRows(school),
    staffRows(school, TEAM, LEAVES),
  );
}
