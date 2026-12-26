import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { STATUS_ROLES } from './design-tokens';
import {
  STATUS_ENUM,
  STATUS_ROLE,
  STATUS_SHAPE,
  isFilledStatus,
  statusRoleOf,
  type StatusDomain,
} from './status-roles';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCHEMA = readFileSync(resolve(HERE, '../../../apps/api/prisma/schema.prisma'), 'utf8');

/** The values of an enum of the database, as `schema.prisma` writes them. */
function valuesOf(name: string): string[] {
  const body = new RegExp(`^enum ${name} \\{([^}]*)\\}`, 'm').exec(SCHEMA)?.[1];
  if (body === undefined) throw new Error(`no enum ${name} in the schema`);
  return body
    .split('\n')
    .map((line) => line.split('//')[0]?.trim() ?? '')
    .filter((line) => line !== '' && !line.startsWith('@'))
    .map((line) => line.split(/\s+/)[0] ?? '');
}

const DOMAINS = Object.keys(STATUS_ROLE) as StatusDomain[];

describe('The meaning of a status', () => {
  it.each(DOMAINS)('is given for every %s the database can hold, and for no other', (domain) => {
    expect(Object.keys(STATUS_ROLE[domain]).sort()).toEqual(valuesOf(STATUS_ENUM[domain]).sort());
  });

  it('is one of the six', () => {
    const used = DOMAINS.flatMap((domain) => Object.values(STATUS_ROLE[domain]));
    expect(used.filter((role) => !STATUS_ROLES.includes(role))).toEqual([]);
  });

  it('is what the design system says of the states a family meets', () => {
    expect(statusRoleOf('attendance', 'LATE')).toBe('caution');
    expect(statusRoleOf('attendance', 'EXCUSED')).toBe('neutral');
    expect(statusRoleOf('invoice', 'OVERDUE')).toBe('negative');
    expect(statusRoleOf('invoice', 'PENDING')).toBe('info');
    expect(statusRoleOf('mood', 'TIRED')).toBe('rest');
  });

  it('is « without follow-up » for a state the screens do not know yet', () => {
    expect(statusRoleOf('invoice', 'DISPUTED')).toBe('neutral');
    expect(statusRoleOf('invoice', 'constructor')).toBe('neutral');
  });

  it('has a shape, so that the colour never speaks alone', () => {
    expect(Object.keys(STATUS_SHAPE).sort()).toEqual([...STATUS_ROLES].sort());
    expect(new Set(Object.values(STATUS_SHAPE)).size).toBe(STATUS_ROLES.length);
  });
});

describe('A filled chip', () => {
  it('is kept for the gravest states', () => {
    expect(isFilledStatus('discipline', 'SUSPENSION')).toBe(true);
    expect(isFilledStatus('security', 'HIGH')).toBe(true);
    expect(isFilledStatus('discipline', 'MINOR')).toBe(false);
    expect(isFilledStatus('invoice', 'OVERDUE')).toBe(false);
  });
});
