import { describe, expect, it } from 'vitest';

import type { ExportedPupil } from './export-files';
import { type GroupsPlan, planGroups } from './plan-groups';
import type { KnownClass, KnownPupil } from './school-snapshot';

const pupil = (ekId: string, groupId: string, groupLabel: string): ExportedPupil => ({
  line: Number(ekId),
  ekId,
  groupId,
  groupLabel,
  name: 'Testfam Sami',
  birthDate: '2021-03-04',
  phone: '',
  sex: 'M',
});

const schoolClass = (id: string, name: string, data: Partial<KnownClass> = {}): KnownClass => ({
  id,
  name,
  level: '3 ans',
  isDeleted: false,
  hasEducator: true,
  ...data,
});

const inClass = (ekId: string, classId: string): Pick<KnownPupil, 'ekId' | 'classId'> => ({
  ekId,
  classId,
});

function plan(
  pupils: ExportedPupil[],
  school: { classes?: KnownClass[]; pupils?: Pick<KnownPupil, 'ekId' | 'classId'>[] } = {},
): GroupsPlan {
  let created = 0;
  return planGroups(pupils, { classes: [], pupils: [], ...school }, () => `new-${++created}`);
}

const codes = ({ remarks }: GroupsPlan) => remarks.map(({ code, item }) => `${code} ${item}`);

describe('planGroups', () => {
  it('creates a class for each group, with its level, and says who is missing in front of it', () => {
    const groups = plan([
      pupil('1', '710', 'Jardin 3 ans: Les Essais'),
      pupil('2', '710', 'Jardin 3 ans: Les Essais'),
      pupil('3', '711', 'Jardin 4 ans: Les Tests'),
    ]);

    expect(groups.create).toEqual([
      { id: 'new-1', name: 'Les Essais', level: 'Jardin 3 ans' },
      { id: 'new-2', name: 'Les Tests', level: 'Jardin 4 ans' },
    ]);
    expect(groups.classOf('710')).toEqual({ id: 'new-1', name: 'Les Essais' });
    expect(codes(groups)).toEqual([
      'groups-without-educator groupe#710',
      'groups-without-educator groupe#711',
    ]);
  });

  it('takes the class that exists, however its name is typed', () => {
    const groups = plan([pupil('1', '710', 'Jardin 3 ans: LES  ESSAIS')], {
      classes: [schoolClass('c1', 'Les Essais')],
    });

    expect(groups.create).toEqual([]);
    expect(groups.classOf('710')).toEqual({ id: 'c1', name: 'Les Essais' });
    expect(codes(groups)).toEqual([]);
  });

  it('does not mix two groups of the same name', () => {
    const groups = plan([
      pupil('1', '710', 'Jardin 3 ans: Groupe A'),
      pupil('2', '711', 'Jardin 4 ans: Groupe A'),
    ]);

    expect(groups.create.map(({ name }) => name)).toEqual([
      'Groupe A (Jardin 3 ans)',
      'Groupe A (Jardin 4 ans)',
    ]);
  });

  it('puts two groups that nothing tells apart in one class', () => {
    const groups = plan([
      pupil('1', '710', 'Jardin 3 ans: Groupe A'),
      pupil('2', '711', 'Jardin 3 ans: Groupe A'),
    ]);

    expect(groups.create).toHaveLength(1);
    expect(groups.classOf('711')).toEqual(groups.classOf('710'));
  });

  it('recognises a class the school renamed, by the pupils who are in it', () => {
    const groups = plan(
      [
        pupil('1', '710', 'Jardin 3 ans: Les Essais'),
        pupil('2', '710', 'Jardin 3 ans: Les Essais'),
        pupil('3', '710', 'Jardin 3 ans: Les Essais'),
      ],
      {
        classes: [schoolClass('c1', 'Les Papillons'), schoolClass('c2', 'Autre')],
        pupils: [inClass('1', 'c1'), inClass('2', 'c1')],
      },
    );

    expect(groups.create).toEqual([]);
    expect(groups.classOf('710')).toEqual({ id: 'c1', name: 'Les Papillons' });
    expect(codes(groups)).toEqual(['renamed-classes groupe#710']);
  });

  it('recognises it for every group that shares it', () => {
    const groups = plan(
      [
        ...['1', '2'].map((ekId) => pupil(ekId, '710', 'Jardin 3 ans: Groupe A')),
        pupil('3', '711', 'Jardin 3 ans: Groupe A'),
      ],
      {
        classes: [schoolClass('c1', 'Les Papillons')],
        pupils: ['1', '2', '3'].map((ekId) => inClass(ekId, 'c1')),
      },
    );

    expect(groups.create).toEqual([]);
    expect(groups.classOf('711')).toEqual({ id: 'c1', name: 'Les Papillons' });
    expect(codes(groups)).toEqual(['renamed-classes groupe#710', 'renamed-classes groupe#711']);
  });

  it('recognises it too when as many pupils have joined those who were in it', () => {
    const groups = plan(
      [
        ...['1', '2', '3', '4'].map((ekId) => pupil(ekId, '710', 'Jardin 3 ans: Les Papillons')),
        ...['5', '6'].map((ekId) => pupil(ekId, '711', 'Jardin 4 ans: Les Tests')),
      ],
      {
        classes: [schoolClass('c1', 'Les Essais'), schoolClass('c2', 'Les Tests')],
        // One of them has left EducaKids since.
        pupils: [
          ...['1', '2', '9'].map((ekId) => inClass(ekId, 'c1')),
          ...['3', '4', '5', '6'].map((ekId) => inClass(ekId, 'c2')),
        ],
      },
    );

    expect(groups.create).toEqual([]);
    expect(groups.classOf('710')).toEqual({ id: 'c1', name: 'Les Essais' });
  });

  it('recognises it by one pupil when it is a class of the same level', () => {
    const groupsAt = (level: string) =>
      plan(
        [
          ...['1', '3', '4'].map((ekId) => pupil(ekId, '710', `${level}: Les Papillons`)),
          ...['2', '5', '6'].map((ekId) => pupil(ekId, '711', 'Jardin 4 ans: Les Tests')),
        ],
        {
          classes: [
            schoolClass('c1', 'Les Essais', { level: 'Jardin 3 ans' }),
            schoolClass('c2', 'Les Tests', { level: 'Jardin 4 ans' }),
          ],
          pupils: [
            ...['1', '2'].map((ekId) => inClass(ekId, 'c1')),
            ...['3', '4', '5', '6'].map((ekId) => inClass(ekId, 'c2')),
          ],
        },
      );

    expect(groupsAt('Jardin 3 ans').classOf('710')).toEqual({ id: 'c1', name: 'Les Essais' });
    expect(groupsAt('Jardin 5 ans').create.map(({ name }) => name)).toEqual(['Les Papillons']);
  });

  it('gives a class cut in two to the group that has most of its pupils', () => {
    const groups = plan(
      [
        pupil('1', '710', 'Jardin 3 ans: Les Papillons'),
        ...['2', '3'].map((ekId) => pupil(ekId, '711', 'Jardin 3 ans: Les Abeilles')),
      ],
      {
        classes: [schoolClass('c1', 'Les Essais')],
        pupils: ['1', '2', '3'].map((ekId) => inClass(ekId, 'c1')),
      },
    );

    expect(groups.classOf('711')).toEqual({ id: 'c1', name: 'Les Essais' });
    expect(groups.create.map(({ name }) => name)).toEqual(['Les Papillons']);
  });

  it('does not take the class of another group for a renamed one', () => {
    const groups = plan(
      [pupil('1', '710', 'Jardin 3 ans: Les Essais'), pupil('2', '711', 'Jardin 4 ans: Les Tests')],
      { classes: [schoolClass('c2', 'Les Tests')], pupils: [inClass('1', 'c2')] },
    );

    expect(groups.create.map(({ name }) => name)).toEqual(['Les Essais']);
  });

  it('asks before creating again a class the school deleted', () => {
    const labels = ['Jardin 3 ans: Les Essais', 'Jardin 3 ans: Les Tests'];
    const groups = plan([pupil('1', '710', labels[0]!), pupil('2', '711', labels[1]!)], {
      classes: [
        schoolClass('c1', 'Les Essais', { isDeleted: true }),
        schoolClass('c2', 'Les Tests (supprimée 2)', { isDeleted: true }),
      ],
    });

    expect(groups.create).toHaveLength(2);
    expect(codes(groups)).toContain('deleted-classes groupe#710');
    expect(codes(groups)).toContain('deleted-classes groupe#711');
  });

  it('leaves a pupil without a group out of any class', () => {
    const groups = plan([pupil('1', '', '')]);

    expect(groups.create).toEqual([]);
    expect(groups.classOf('')).toBeNull();
    expect(codes(groups)).toEqual([]);
  });

  it('says which existing classes have nobody in front of them', () => {
    const groups = plan([pupil('1', '710', 'Jardin 3 ans: Les Essais')], {
      classes: [schoolClass('c1', 'Les Essais', { hasEducator: false })],
    });

    expect(codes(groups)).toEqual(['groups-without-educator groupe#710']);
  });
});
