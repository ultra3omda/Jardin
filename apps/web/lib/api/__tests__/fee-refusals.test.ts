import { describe, expect, it } from 'vitest';

import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

import { apiFailure, errorMessage } from '../error-message';

/** The API words its refusals in French; the interface may be in another language. */
const SENTENCE_OF_THE_API = 'Phrase du serveur, en français.';

const REFUSALS = [
  'FEE_TYPE_NOT_FOUND',
  'FEE_TYPE_ASSIGNED',
  'FEE_TYPE_INVOICED',
  'FEE_TYPE_INACTIVE',
  'FEE_TARGET_REQUIRED',
  'FEE_NO_STUDENT',
  'FEE_YEAR_MISMATCH',
  'FEE_DUE_DATE_TOO_FAR',
  'FEE_SCHEDULE_TOO_LONG',
  'FEE_AMOUNT_TOO_HIGH',
  'FEE_ADVANCE_EXCEEDS_AMOUNT',
  'CLASS_NOT_FOUND',
  'INSTALLMENT_NOT_FOUND',
  'INSTALLMENT_ALREADY_INVOICED',
  'FEE_ASSIGNMENT_NOT_FOUND',
  'FEE_ASSIGNMENT_PAID',
  'FEE_ASSIGNMENT_INVOICED',
  'FEE_AMOUNT_BELOW_INVOICED',
  'STUDENT_HAS_OPEN_BALANCE',
];

describe('a refusal of the fee screens', () => {
  it.each(REFUSALS)('%s is said in the language of the interface', (code) => {
    const error = apiFailure(400, code, { code, message: SENTENCE_OF_THE_API });

    const said = [fr, en, es, ar].map(({ errors }) => errorMessage(error, errors));

    expect(said).not.toContain(SENTENCE_OF_THE_API);
    expect(new Set(said).size).toBe(4);
  });
});
