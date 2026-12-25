/** Whom the screens are made for, when somebody opens one by its address. */
import { whyScreenClosed } from '@/lib/screen-readers';

import { CASES, PLATFORM_SCREENS, SCREENS, screensFor } from './screens';

/** The hub answers for those of its folder. */
const OUTSIDE_THE_HUB = Object.keys(SCREENS).filter((name) => !/^manage(\/|$)/.test(name));

/** As the navigator calls them: a section has a page of its own, next to those it leads to. */
const SECTIONS = ['students', 'classes', 'pedagogy', 'messages'];
const inTheNavigator = (name: string) => (SECTIONS.includes(name) ? `${name}/index` : name);

describe.each(CASES)('to $role in a $school', ({ role, school }) => {
  const open = screensFor(role, school);

  it.each(OUTSIDE_THE_HUB)('%s', (name) => {
    const isOpen = whyScreenClosed(inTheNavigator(name), role, school) === null;

    expect(isOpen).toBe(open.includes(name));
  });

  it.each(PLATFORM_SCREENS)('%s, which is for Klasso', (name) => {
    expect(whyScreenClosed(name, role, school)).toBe('platform');
  });
});

describe.each(['COMMERCIAL', 'SUPER_ADMIN'] as const)('to %s, who has no school', (role) => {
  it.each(['commercial', 'dashboard', 'notifications', 'profile'])('%s opens', (name) => {
    expect(whyScreenClosed(name, role, undefined)).toBeNull();
  });

  it.each(['students', 'classes/index', 'messages', 'life', 'parent/homework', 'pedagogy/index'])(
    '%s is that of a school',
    (name) => {
      expect(whyScreenClosed(name, role, undefined)).toBe('noSchool');
    },
  );
});

it('a page over a list is for those the list is for, unless it is said otherwise', () => {
  expect(whyScreenClosed('classes/attendance/[id]', 'STAFF', 'PRIMARY_SCHOOL')).toBeNull();
  expect(whyScreenClosed('classes/schedule', 'STAFF', 'PRIMARY_SCHOOL')).toBe('teachers');
  expect(whyScreenClosed('pedagogy/homework/[id]', 'PARENT', 'MIXED')).toBe('classroom');
  expect(whyScreenClosed('messages/new', 'PARENT', 'MIXED')).toBeNull();
});

it('a section is not closed as a whole to those one of its pages is for', () => {
  expect(whyScreenClosed('pedagogy', 'PARENT', 'PRIMARY_SCHOOL')).toBeNull();
  expect(whyScreenClosed('classes', 'STAFF', 'PRIMARY_SCHOOL')).toBeNull();
});

it('says first that a nursery has no use for a screen, whoever opens it', () => {
  expect(whyScreenClosed('pedagogy/evaluations/index', 'PARENT', 'KINDERGARTEN')).toBe('nursery');
  expect(whyScreenClosed('parent/homework', 'TEACHER', 'KINDERGARTEN')).toBe('nursery');
  expect(whyScreenClosed('bulletin/[id]', 'PARENT', 'KINDERGARTEN')).toBe('nursery');
});
