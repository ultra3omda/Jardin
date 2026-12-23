import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const SOURCES = join(__dirname, '../..');
const NAMES = join(__dirname, '../../../../web/components/audit/action-names.ts');

const DOTTED = /'([a-z_]+(?:\.[a-z_]+)+)'/g;
/** `safety_drill.${what}`: only the beginning can be read. */
const BEGINNING = /action: `([a-z_]+\.)\$\{/g;
/** Settings, files and hosts look the same. */
const NOT_AN_ACTION = /^(app|database|email|req|sms)\.|\.(io|json|tn)$/;
/** Traces of the platform, and the renewals of sessions, which the journal leaves out. */
const NOT_FOR_SCHOOLS = /^(admin\.|commercial\.|ops\.super_admin\.|demo\.(?!login$)|auth\.refresh)/;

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
  .filter((text) => !NOT_AN_ACTION.test(text) && !NOT_FOR_SCHOOLS.test(text))
  .sort();

describe('The journal that directors read', () => {
  it('finds the actions in the sources', () => {
    expect(actions).toEqual(
      expect.arrayContaining(['class.promotion_committed', 'safety_drill.', 'student.deleted']),
    );
  });

  it('has a French name for each action, in apps/web/components/audit/action-names.ts', () => {
    const names = readFileSync(NAMES, 'utf8');
    const isNamed = (action: string) =>
      names.includes(action.endsWith('.') ? `'${action}` : `'${action}'`);

    expect(actions.filter((action) => !isNamed(action))).toEqual([]);
  });
});
