import { describe, expect, it } from 'vitest';

import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

import { apiFailure, errorMessage } from '../error-message';

/** The API words its refusals in French; the interface may be in another language. */
const SENTENCE_OF_THE_API = 'Phrase du serveur, en français.';

const REFUSALS = [
  'HEALTH_RECORD_ALREADY_EXISTS',
  'ASSIGNMENT_ALREADY_EXISTS',
  'BUS_ROUTE_NOT_FOUND',
  'BUS_STOP_NOT_FOUND',
  'STUDENT_NOT_FOUND',
  'DISH_NOT_FOUND',
  'RESERVATION_NOT_FOUND',
  'PARENT_CANCEL_ONLY',
];

describe('a refusal of the health, canteen and bus screens', () => {
  it.each(REFUSALS)('%s is said in the language of the interface', (code) => {
    const error = apiFailure(400, code, { code, message: SENTENCE_OF_THE_API });

    const said = [fr, en, es, ar].map(({ errors }) => errorMessage(error, errors));

    expect(said).not.toContain(SENTENCE_OF_THE_API);
    expect(new Set(said).size).toBe(4);
  });
});
