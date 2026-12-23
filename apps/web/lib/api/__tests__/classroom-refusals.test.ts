import { expect, it } from 'vitest';

import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

import { ApiError } from '../api-error';
import { errorMessage } from '../error-message';

/** What the API refuses about a school day, with a French sentence. */
const REFUSALS = [
  'ACTIVITY_NOT_FOUND',
  'ATTACHMENT_URL_FORBIDDEN',
  'CHILD_NOT_PARTICIPANT',
  'HOMEWORK_ALREADY_TRACKED',
  'HOMEWORK_NOT_FOUND',
  'INCIDENT_NOT_FOUND',
  'JOURNAL_ENTRY_EMPTY',
  'NOT_OBSERVATION_AUTHOR',
  'OBSERVATION_NOT_FOUND',
  'PARTICIPATION_ALREADY_EXISTS',
  'PHOTO_URL_FORBIDDEN',
  'REPORT_NOT_FOUND',
  'REPORT_NOT_VISIBLE',
  'RESPONSIBLE_NOT_FOUND',
];

it.each(REFUSALS)('explains %s in the language of the interface', (code) => {
  const message = 'La phrase française du serveur.';
  const refusal = new ApiError(400, message, code, { code, message });

  const sentences = [fr, en, es, ar].map(({ errors }) => errorMessage(refusal, errors));

  expect(new Set([message, ...sentences]).size).toBe(5);
});
