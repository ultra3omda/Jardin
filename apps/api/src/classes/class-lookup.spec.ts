import { describe, expect, it } from 'vitest';

import { matchClass } from './class-lookup';

const classes = [
  { id: 'cp-a', name: 'CP-A' },
  { id: 'cp-b', name: 'CP-B' },
  { id: '6e-a', name: '6ème A' },
];

describe('matchClass', () => {
  it.each([
    ['CP-A', 'cp-a'],
    [' cp-a ', 'cp-a'],
    ['CP A', 'cp-a'],
    ['cpb', 'cp-b'],
    ['6eme a', '6e-a'],
  ])('reads "%s" as the class %s', (typed, expected) => {
    expect(matchClass(classes, typed)?.id).toBe(expected);
  });

  it.each(['CP', 'CP-C', '', '  ', '---'])('finds no class for "%s"', (typed) => {
    expect(matchClass(classes, typed)).toBeNull();
  });

  it('prefers the exact name to one that only looks like it', () => {
    const twins = [...classes, { id: 'cp a', name: 'CP A' }];

    expect(matchClass(twins, 'CP A')?.id).toBe('cp a');
    expect(matchClass(twins, 'CP-A')?.id).toBe('cp-a');
  });

  it('does not choose between two classes that look like the typed name', () => {
    const twins = [...classes, { id: 'cp a', name: 'CP A' }];

    expect(matchClass(twins, 'cpa')).toBeNull();
  });
});
