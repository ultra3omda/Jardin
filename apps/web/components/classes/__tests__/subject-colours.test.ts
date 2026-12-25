import { describe, expect, it } from 'vitest';

import { subjectColours } from '../subject-colours';

const SUBJECTS = ['الرياضيات', 'العربية', 'الرسم', 'Français', 'Motricité', 'Éveil'];

describe('Colours of the subjects', () => {
  it('are all different, in whatever language the school writes', () => {
    const colours = subjectColours(SUBJECTS);

    expect([...colours.keys()].sort()).toEqual([...SUBJECTS].sort());
    expect(new Set(colours.values()).size).toBe(SUBJECTS.length);
  });

  it('do not depend on the lesson that comes first', () => {
    const reversed = subjectColours([...SUBJECTS].reverse());

    SUBJECTS.forEach((subject) =>
      expect(reversed.get(subject)).toBe(subjectColours(SUBJECTS).get(subject)),
    );
  });

  it('are used again when there are more subjects than colours', () => {
    const many = Array.from({ length: 30 }, (_, index) => `Atelier ${index}`);

    expect([...subjectColours(many).values()].every(Boolean)).toBe(true);
  });
});
