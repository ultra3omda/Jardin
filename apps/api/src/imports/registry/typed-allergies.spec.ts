import { SUPPORTED_LOCALES } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { importTexts } from '../texts';
import { readAllergies } from './typed-allergies';

describe('readAllergies', () => {
  it('keeps what is written', () => {
    expect(readAllergies('Arachides, lactose')).toBe('Arachides, lactose');
  });

  it('keeps an allergy written without its cause', () => {
    expect(readAllergies('Allergie sévère')).toBe('Allergie sévère');
  });

  it.each(SUPPORTED_LOCALES)('erases with the word that the remarks give in %s', (locale) => {
    expect(readAllergies(importTexts(locale).allergy.none)).toBeNull();
  });

  it.each([
    "pas d'allergie",
    'Sans allergie connue',
    'no allergies',
    'sin alergias',
    'بدون حساسية',
  ])('erases with « %s »', (typed) => {
    expect(readAllergies(typed)).toBeNull();
  });

  it.each([undefined, '', '-', '0', 'non', 'RAS'])(
    'leaves what the school wrote when the cell says « %s »: it is not sure enough',
    (typed) => {
      expect(readAllergies(typed)).toBeUndefined();
    },
  );
});
