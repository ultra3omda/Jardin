import { describe, expect, it } from 'vitest';

import { ofPerson } from '../of-person';

describe('ofPerson', () => {
  it.each([
    ['Salma Gharbi', 'de Salma Gharbi'],
    ['Amine Gharbi', 'd’Amine Gharbi'],
    ['Élyes Gharbi', 'd’Élyes Gharbi'],
    ['Youssef Gharbi', 'de Youssef Gharbi'],
    ['Hamza Gharbi', 'de Hamza Gharbi'],
    ['سلمى', 'de سلمى'],
  ])('says whose something is: %s', (name, expected) => {
    expect(ofPerson(name)).toBe(expected);
  });
});
