/**
 * What is done in Klasso is called the same on the phone and on the website, where a test of the
 * API checks that each action has a name: `apps/web/messages/<language>/activityJournal.json`.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import i18n from '@/lib/i18n';
import { eventName } from '../event-name';

const LANGUAGES = ['fr', 'en', 'es', 'ar'];
const WEB_TEXTS = path.resolve(__dirname, '../../../../web/messages');
/** The Klasso team belongs to no school: it reads the words of a primary school, as on the website. */
const TWO_SCHOOLS = /\{schoolType, select, kindergarten \{[^}]*\} other \{([^}]*)\}\}/g;

function onTheWebsite(language: string): Record<string, string> {
  const file = readFileSync(path.join(WEB_TEXTS, language, 'activityJournal.json'), 'utf8');
  const { actions } = JSON.parse(file) as { actions: Record<string, string> };
  return Object.fromEntries(
    Object.entries(actions).map(([code, name]) => [code, name.replace(TWO_SCHOOLS, '$1')]),
  );
}

it.each(LANGUAGES)('calls everything that is done as the website does (%s)', (language) => {
  const names = i18n.getResource(language, 'translation', 'home.events') as unknown;

  expect(names).toEqual(onTheWebsite(language));
});

it('names an action, or writes its code when it does not know it', () => {
  expect(eventName('auth.login.blocked.email_unverified', i18n.t)).toBe(
    'Connexion refusée : adresse non confirmée',
  );
  expect(eventName('moon.landed', i18n.t)).toBe('moon.landed');
});
