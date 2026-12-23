import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { PEOPLE_IN_THE_SCHEMA } from './what-it-holds';

const PEOPLE = ['User', 'Student'];
const NAMES_SOMEBODY = /(userId|UserId|ById|authorId|senderId|studentId)$/;

/** Every column that says whom a row is about, or who wrote it: `Message.senderId`. */
function columnsThatNameSomebody(): string[] {
  return Prisma.dmmf.datamodel.models.flatMap(({ name: model, fields }) => {
    const keys = fields
      .filter(({ type }) => PEOPLE.includes(type))
      .flatMap(({ relationFromFields }) => relationFromFields ?? []);
    const named = fields
      .filter(({ kind, name }) => kind === 'scalar' && NAMES_SOMEBODY.test(name))
      .map(({ name }) => name);
    return [...new Set([...keys, ...named])].map((column) => `${model}.${column}`);
  });
}

describe('the export of one’s own data', () => {
  it('knows, for each table that names somebody, whether it is in the file and why', () => {
    expect(Object.keys(PEOPLE_IN_THE_SCHEMA).sort()).toEqual(columnsThatNameSomebody().sort());
  });

  it('gives a reason for everything it leaves out', () => {
    for (const { section, leftOut } of Object.values(PEOPLE_IN_THE_SCHEMA)) {
      expect(Boolean(section) !== Boolean(leftOut)).toBe(true);
    }
  });
});
