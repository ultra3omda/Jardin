import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const SOURCES = join(__dirname, '../..');
const NAMES = join(__dirname, '../../../../web/components/audit');

const DOTTED = /'([a-z_]+(?:\.[a-z_]+)+)'/g;
/** `safety_drill.${what}`: only the beginning can be read. */
const BEGINNING = /action: `([a-z_]+\.)\$\{/g;
/** Settings, files and hosts look the same. */
const NOT_AN_ACTION = /^(app|database|email|req|sms)\.|\.(invalid|io|json|tn)$/;
/** Traces of the platform, and the renewals of sessions: the journal of a school leaves them out. */
const OF_THE_PLATFORM = /^(admin\.|commercial\.|ops\.super_admin\.|demo\.(?!login$)|auth\.refresh)/;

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

function withoutName(those: string[], file: string): string[] {
  const names = readFileSync(join(NAMES, file), 'utf8');
  const isNamed = (action: string) =>
    names.includes(action.endsWith('.') ? `'${action}` : `'${action}'`);
  return those.filter((action) => !isNamed(action));
}

describe('The journals that people read', () => {
  it('find the actions in the sources', () => {
    expect(actions).toEqual(
      expect.arrayContaining(['admin.tenant.created', 'safety_drill.', 'student.deleted']),
    );
  });

  it('have a French name for what is done in a school: components/audit/action-names.ts', () => {
    const ofSchools = actions.filter((action) => !OF_THE_PLATFORM.test(action));
    expect(withoutName(ofSchools, 'action-names.ts')).toEqual([]);
  });

  it('have one for what the platform does: components/audit/platform-action-names.ts', () => {
    const ofThePlatform = actions.filter((action) => OF_THE_PLATFORM.test(action));
    expect(withoutName(ofThePlatform, 'platform-action-names.ts')).toEqual([]);
  });
});
