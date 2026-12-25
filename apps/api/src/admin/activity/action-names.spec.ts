import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const SOURCES = join(__dirname, '../..');
const WEB = join(__dirname, '../../../../web');

const DOTTED = /'([a-z_]+(?:\.[a-z_]+)+)'/g;
/** `safety_drill.${what}`: only the beginning can be read. */
const BEGINNING = /action: `([a-z_]+\.)\$\{/g;
/** Settings, files, hosts and the tags of a crash of the phone app look the same. */
const NOT_AN_ACTION = /^(app|database|email|mobile|req|sms)\.|\.(invalid|io|json|tn)$/;
/** Traces of the platform, and the renewals of sessions: the journal of a school leaves them out. */
const OF_THE_PLATFORM = /^(admin\.|commercial\.|ops\.super_admin\.|demo\.|auth\.refresh)/;

function sourcesIn(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourcesIn(path);
    return /(?<!\.spec)\.ts$/.test(entry.name) ? [readFileSync(path, 'utf8')] : [];
  });
}

const sources = sourcesIn(SOURCES).join('\n');
const read = (pattern: RegExp) => [...sources.matchAll(pattern)].map(([, found]) => found!);
const actions = [...new Set([...read(DOTTED), ...read(BEGINNING)])]
  .filter((text) => !NOT_AN_ACTION.test(text))
  .sort();

const readFile = (path: string): string => readFileSync(join(WEB, path), 'utf8');
/** What the director can look for. */
const offered = [...readFile('components/audit/action-names.ts').matchAll(DOTTED)].map(
  ([, action]) => action!,
);
/** In French; a test of the site checks that the other languages have the same ones. */
const texts = JSON.parse(readFile('messages/fr/activityJournal.json')) as { actions: object };
const named = Object.keys(texts.actions);

/** The files of texts write a dot as `_`. */
const spelled = (action: string): string => action.replaceAll('.', '_');
/** Of an action whose end is only known when it is written, the beginning is looked for. */
const isIn = (those: string[], action: string): boolean =>
  those.some((one) =>
    action.endsWith('.')
      ? spelled(one).startsWith(spelled(action))
      : spelled(one) === spelled(action),
  );

describe('The journals that people read', () => {
  it('find the actions in the sources', () => {
    expect(actions).toEqual(
      expect.arrayContaining(['admin.tenant.created', 'safety_drill.', 'student.deleted']),
    );
  });

  it('have a name for every action: apps/web/messages/fr/activityJournal.json', () => {
    expect(actions.filter((action) => !isIn(named, action))).toEqual([]);
  });

  it('offer to look for what is done in a school: apps/web/components/audit/action-names.ts', () => {
    const ofSchools = actions.filter((action) => !OF_THE_PLATFORM.test(action));
    expect(ofSchools.filter((action) => !isIn(offered, action))).toEqual([]);
  });
});
