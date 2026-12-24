/** What the families of the kindergarten pay for. */
import type { FeePlan } from '../shared/fees';

export const NURSERY_FEES: FeePlan[] = [
  {
    key: 'care',
    name: 'Garde du trimestre',
    category: 'STANDARD',
    recurrence: 'TERM',
    line: { label: 'Un mois de garde', quantity: 1, unitPrice: '260.000' },
    unpaidFrom: { 'Adam Zouari': 2, 'Rayan Slimani': 1, 'Eya Cherni': 2 },
    inCash: {
      'Nour Bouazizi': { session: 0, at: '08:05' },
      'Aymen Saadaoui': { session: 0, at: '08:20' },
      'Lina Jaziri': { session: 0, at: '16:05', part: '120.000' },
      'Hedi Mansour': { session: 1, at: '08:15' },
      'Farah Nasri': { session: 2, at: '16:10' },
    },
  },
  {
    key: 'meals',
    name: 'Repas et goûters',
    category: 'OPTIONNEL',
    recurrence: 'MONTHLY',
    line: { label: 'Repas et goûter', quantity: 22, unitPrice: '3.500' },
    unpaidFrom: { 'Rayan Slimani': 2 },
  },
];
