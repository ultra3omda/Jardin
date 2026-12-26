import { describe, expect, it } from 'vitest';

import { initialsOf } from '../initials';

describe('The initials of a person', () => {
  it('are the first letter of the first name and of the family name, in capitals', () => {
    expect(initialsOf('Lina', 'Ben Ali')).toBe('LB');
    expect(initialsOf('élyes', 'zouari')).toBe('ÉZ');
    expect(initialsOf('  Sami ', ' Trabelsi')).toBe('ST');
  });

  it('are one letter for a name written in Arabic: two would join into a word nobody wrote', () => {
    expect(initialsOf('لينا', 'الطرابلسي')).toBe('ل');
    expect(initialsOf('سلمى', 'بن علي')).toBe('س');
    // A family name alone still gives its letter.
    expect(initialsOf('', 'الطرابلسي')).toBe('ا');
  });

  it('are what there is when a name is missing', () => {
    expect(initialsOf('Lina', '')).toBe('L');
    expect(initialsOf('', '')).toBe('');
  });
});
