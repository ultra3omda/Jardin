import { describe, expect, it } from 'vitest';

import { dishesBesideCourses } from './canteen-menu';

const NOTHING = { starter: null, main: null, dessert: null, vegetarian: null };
const dishes = [{ name: 'Couscous royal' }, { name: 'Yaourt' }];

describe('dishesBesideCourses', () => {
  it('names every dish of a menu without courses', () => {
    expect(dishesBesideCourses({ ...NOTHING, dishes })).toEqual(['Couscous royal', 'Yaourt']);
  });

  it('leaves out a dish that a course names already, however it was typed', () => {
    const menu = { ...NOTHING, main: ' couscous royal', dishes };

    expect(dishesBesideCourses(menu)).toEqual(['Yaourt']);
  });

  it('has nothing to add when the courses say it all', () => {
    const menu = { ...NOTHING, vegetarian: 'Couscous royal', dessert: 'Yaourt', dishes };

    expect(dishesBesideCourses(menu)).toEqual([]);
  });

  it('keeps a dish of which a course only names a part', () => {
    expect(dishesBesideCourses({ ...NOTHING, main: 'Couscous', dishes })).toHaveLength(2);
  });
});
