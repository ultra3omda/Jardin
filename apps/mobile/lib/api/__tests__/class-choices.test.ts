jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { classOptions } from '../class-choices';
import { dayAfter } from '../school-day';

const schoolClass = (id: string, name: string, schoolYear: string) => ({
  id,
  name,
  level: name,
  schoolYear,
});

it('puts the classes of the teacher first, and those of next year last', () => {
  // In the order of the API, the latest year first.
  const classes = [
    schoolClass('next', 'CP-A', '2027-2028'),
    schoolClass('other', 'CE1-A', '2026-2027'),
    schoolClass('mine', 'CP-A', '2026-2027'),
    schoolClass('past', 'CP-A', '2025-2026'),
    schoolClass('older', 'CP-A', '2024-2025'),
  ];

  const options = classOptions(classes, new Set(['mine', 'past']), '2026-2027');

  expect(options).toEqual([
    { value: 'mine', label: 'CP-A', hint: 'Votre classe, 2026-2027' },
    { value: 'other', label: 'CE1-A', hint: '2026-2027' },
    { value: 'past', label: 'CP-A', hint: 'Votre classe, 2025-2026' },
    { value: 'older', label: 'CP-A', hint: '2024-2025' },
    { value: 'next', label: 'CP-A', hint: '2027-2028' },
  ]);
});

it('steps over the end of a month and of a year', () => {
  expect(dayAfter('2026-12-31')).toBe('2027-01-01');
  expect(dayAfter('2028-03-01', -1)).toBe('2028-02-29');
});
