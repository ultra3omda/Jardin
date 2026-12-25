/** What the families of the primary school pay for. */
import type { FeePlan } from '../shared/fees';

const LINA = 'Lina Ben Ali';

export const PRIMARY_FEES: FeePlan[] = [
  {
    key: 'tuition',
    name: 'Scolarité du trimestre',
    category: 'STANDARD',
    recurrence: 'TERM',
    line: { label: 'Un mois de scolarité', quantity: 1, unitPrice: '320.000' },
    unpaidFrom: {
      [LINA]: 2,
      'Aziz Lassoued': 1,
      'Rayan Mejri': 2,
      'Donia Jbeli': 2,
      'Slim Toumi': 2,
      'Amani Jelassi': 2,
    },
    inCash: {
      'Yasmine Saidi': { session: 0, at: '08:10' },
      'Hatem Saidi': { session: 0, at: '08:12' },
      'Bochra Aouadi': { session: 0, at: '15:35', part: '150.000' },
      'Iheb Gharbi': { session: 1, at: '08:05' },
      'Oussama Nasri': { session: 2, at: '15:50' },
    },
  },
  {
    key: 'canteen',
    name: 'Cantine',
    category: 'OPTIONNEL',
    recurrence: 'MONTHLY',
    line: { label: 'Repas', quantity: 22, unitPrice: '4.000' },
    payers: [LINA, 'Karim Ben Ali', 'Yacine Mansour', 'Aya Hammami', 'Emna Sassi', 'Maram Sghaier'],
    unpaidFrom: { 'Maram Sghaier': 2 },
  },
];
