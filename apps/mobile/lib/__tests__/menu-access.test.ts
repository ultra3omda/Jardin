/** The menus of the phone against the screens each role may open, both ways. */
import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import type { TenantType } from '@/lib/auth/types';
import { familyShortcuts } from '@/lib/family-shortcuts';
import { hrefOf } from '@/lib/manage-hub';
import { toolsFor } from '@/lib/manage-tools';
import { getTabsForRole } from '@/lib/tabs';

import { CASES, PLATFORM_SCREENS, SCREENS, screensFor, type SchoolRole } from './screens';

const GROUP = '/(app)/';

/** Open to these roles, and left out of their menus on purpose. */
const LEFT_OUT: Partial<Record<SchoolRole, string[]>> = {
  // They read the announcements in the messages. The screen that writes them offers to delete
  // those of the others, which the API refuses.
  TEACHER: ['manage/announcements'],
  // Each school has to say whether its staff may see the till: nothing asks it yet.
  STAFF: ['manage/caisse', 'manage/announcements'],
};

/** Every way a menu offers. */
function menuOf(role: SchoolRole, school: TenantType): string[] {
  const routes = [
    ...toolsFor(role, school).map((tool) => String(hrefOf(tool))),
    ...(role === 'PARENT' ? familyShortcuts(school).map(({ route }) => route) : []),
  ];
  return [
    ...getTabsForRole(role, school).map(({ name }) => name),
    ...routes.map((route) => route.slice(GROUP.length)),
  ];
}

/** The screens that open without knowing what about: a pupil, a conversation, a new entry. */
function screensOfTheApp(): string[] {
  const folder = join(__dirname, '../../app/(app)');
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile() && file.name.endsWith('.tsx'))
    .map((file) => relative(folder, join(file.parentPath, file.name)).split(sep).join('/'))
    .filter((path) => !/_layout|\[|new\.tsx$/.test(path))
    .map((path) => path.replace(/(\/index)?\.tsx$/, ''));
}

it('knows every screen, and whom it is for', () => {
  const known = [...Object.keys(SCREENS), ...PLATFORM_SCREENS];

  expect(screensOfTheApp().sort()).toEqual(known.sort());
});

describe.each(CASES)('the menus of $role in a $school', ({ role, school }) => {
  const shown = menuOf(role, school);
  const open = screensFor(role, school);

  it('only lead to screens that have something for them', () => {
    expect(shown.filter((name) => !open.includes(name))).toEqual([]);
  });

  it('lead to every screen made for them', () => {
    const isReached = (name: string) =>
      shown.includes(name) || SCREENS[name]?.from?.some((from) => open.includes(from));

    expect(open.filter((name) => !isReached(name))).toEqual(LEFT_OUT[role] ?? []);
  });

  it('show a tool once', () => {
    const tools = toolsFor(role, school).map(hrefOf);

    expect(new Set(tools).size).toBe(tools.length);
  });
});
