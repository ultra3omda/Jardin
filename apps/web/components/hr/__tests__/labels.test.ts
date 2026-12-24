import { createTranslator } from 'next-intl';
import { expect, it } from 'vitest';

import type { ContractType } from '@/lib/api/hr';
import ar from '@/messages/ar/index';

import { CONTRACT_TYPES, nameOf, namesOf } from '../labels';

const t = createTranslator({ locale: 'ar', messages: ar, namespace: 'hr' });

it('names a code in the language of the page', () => {
  expect(nameOf(CONTRACT_TYPES, 'TEMPS_PARTIEL', t)).toBe('عقد بدوام جزئي');
  expect(Object.keys(namesOf(CONTRACT_TYPES, t))).toEqual([
    'CDI',
    'CDD',
    'VACATAIRE',
    'TEMPS_PARTIEL',
  ]);
});

it('shows a code that it does not know yet as it is, rather than nothing', () => {
  expect(nameOf(CONTRACT_TYPES, 'APPRENTICE' as ContractType, t)).toBe('APPRENTICE');
});
