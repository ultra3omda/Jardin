import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import fr from '@/lib/i18n/locales/fr';
import { DOMAIN_ORDER, MANAGE_ENTRIES, MANAGE_PAGES, TOOLS, hrefOf } from '@/lib/manage-hub';
import { toolGroups, toolsFor, whyClosed } from '@/lib/manage-tools';

const SCREENS = readdirSync(join(__dirname, '../../app/(app)/manage'))
  .map((file) => file.replace(/\.tsx$/, ''))
  .filter((screen) => screen !== 'index' && screen !== '_layout');

const { entries, nursery } = fr.manage;

describe('the management hub', () => {
  it('knows every screen of its folder, and nothing else', () => {
    expect([...MANAGE_PAGES].sort()).toEqual(SCREENS.sort());
  });

  it('shows each tool of the direction once, under a domain, in the order of the domains', () => {
    const groups = toolGroups('SCHOOL_ADMIN', 'PRIMARY_SCHOOL');

    expect(groups.map(({ domain }) => domain)).toEqual([...DOMAIN_ORDER]);
    expect(groups.flatMap(({ tools }) => tools).sort()).toEqual(
      toolsFor('SCHOOL_ADMIN', 'PRIMARY_SCHOOL').sort(),
    );
  });

  it('shows no domain that would be empty', () => {
    expect(toolGroups('STAFF', 'KINDERGARTEN').map(({ domain }) => domain)).toEqual([
      'scolarite',
      'vieEcole',
      'rh',
      'communication',
      'parametres',
    ]);
  });

  it('keeps the money together', () => {
    const money = toolGroups('SCHOOL_ADMIN', 'MIXED').find(({ domain }) => domain === 'finance');

    expect(money?.tools.map(hrefOf)).toEqual([
      '/(app)/manage/finance',
      '/(app)/manage/caisse',
      '/(app)/manage/unpaid',
    ]);
  });
});

describe('the tools of each role', () => {
  it('give the staff what they keep every day, and not the till before the school says so', () => {
    expect(toolsFor('STAFF', 'PRIMARY_SCHOOL')).toEqual([
      'students',
      'canteen',
      'transport',
      'health',
      'security',
      'my-file',
      'appointments',
      'calendar',
      'imports',
    ]);
  });

  it('give a teacher the marks, the observations and the appointments', () => {
    expect(toolsFor('TEACHER', 'PRIMARY_SCHOOL')).toEqual([
      'students',
      'marks',
      'observations',
      'activities',
      'discipline',
      'my-file',
      'appointments',
      'calendar',
    ]);
  });

  it('have no marks and no sanctions at the nursery', () => {
    expect(toolsFor('TEACHER', 'KINDERGARTEN')).toEqual([
      'students',
      'observations',
      'activities',
      'my-file',
      'appointments',
      'calendar',
    ]);
    expect(toolsFor('SCHOOL_ADMIN', 'KINDERGARTEN')).toContain('journal');
    expect(toolsFor('SCHOOL_ADMIN', 'KINDERGARTEN')).not.toContain('subjects');
  });

  it('are none for a parent and for the people of the platform', () => {
    expect(toolsFor('PARENT', 'PRIMARY_SCHOOL')).toEqual([]);
    expect(toolsFor('SUPER_ADMIN', 'PRIMARY_SCHOOL')).toEqual([]);
  });
});

describe('the words of the nursery', () => {
  const OF_A_SCHOOL = /élève|classe|enseignant/i;
  const inANursery = TOOLS.filter((tool) =>
    (MANAGE_ENTRIES[tool].schools ?? ['KINDERGARTEN']).includes('KINDERGARTEN'),
  );

  it('replace those of a school, wherever a tool speaks of pupils, classes or teachers', () => {
    const toReplace = inANursery.filter((tool) =>
      OF_A_SCHOOL.test(Object.values(entries[tool]).join()),
    );

    expect(Object.keys(nursery).sort()).toEqual(toReplace.sort());
  });

  it('hold none of them', () => {
    const said = Object.values(nursery).flatMap((texts) => Object.values(texts));

    expect(said.filter((text) => OF_A_SCHOOL.test(text))).toEqual([]);
  });
});

describe('a screen opened by its address', () => {
  it('stays closed to the roles the API refuses', () => {
    expect(whyClosed('finance', 'TEACHER', 'PRIMARY_SCHOOL')).toBe('role');
    expect(whyClosed('finance', 'STAFF', 'PRIMARY_SCHOOL')).toBe('role');
    expect(whyClosed('finance', 'SCHOOL_ADMIN', 'PRIMARY_SCHOOL')).toBeNull();
    expect(whyClosed('observations', 'PARENT', 'PRIMARY_SCHOOL')).toBe('role');
  });

  it('opens to those the API answers, even when it is left out of their tools', () => {
    expect(whyClosed('caisse', 'STAFF', 'PRIMARY_SCHOOL')).toBeNull();
  });

  it('stays closed in a school that has no use for it', () => {
    expect(whyClosed('subjects', 'SCHOOL_ADMIN', 'KINDERGARTEN')).toBe('school');
    expect(whyClosed('subjects', 'SCHOOL_ADMIN', 'MIXED')).toBeNull();
  });

  it('stays closed when nobody said whom it is for', () => {
    expect(whyClosed('unknown', 'SCHOOL_ADMIN', 'MIXED')).toBe('role');
  });
});
