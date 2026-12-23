import { AttendanceStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { compareWithStored, noticeFor, type StoredLine } from './attendance-changes';

const { ABSENT, EXCUSED, LATE, PRESENT } = AttendanceStatus;

describe('noticeFor', () => {
  it.each([
    [null, ABSENT, 'absence'],
    [null, EXCUSED, 'absence'],
    [PRESENT, ABSENT, 'absence'],
    [LATE, ABSENT, 'absence'],
    [null, LATE, 'late'],
    [PRESENT, LATE, 'late'],
    [ABSENT, PRESENT, 'correction'],
    [EXCUSED, PRESENT, 'correction'],
    [ABSENT, LATE, 'correction'],
    [LATE, PRESENT, 'correction'],
  ] as const)('from %s to %s, tells the parents of: %s', (from, to, notice) => {
    expect(noticeFor(from, to)).toBe(notice);
  });

  it.each([
    [null, PRESENT],
    [PRESENT, PRESENT],
    [ABSENT, ABSENT],
    [LATE, LATE],
    // Justifying an absence, or withdrawing the justification, is not a new absence.
    [ABSENT, EXCUSED],
    [EXCUSED, ABSENT],
  ])('from %s to %s, tells them nothing', (from, to) => {
    expect(noticeFor(from, to)).toBeNull();
  });
});

describe('compareWithStored', () => {
  const stored: StoredLine = {
    id: 'a1',
    studentId: 's1',
    classId: 'c1',
    status: ABSENT,
    notes: 'certificat médical',
    recordedById: 'teacher',
  };

  it('finds nothing to write when the sheet says what is already stored', () => {
    expect(compareWithStored(stored, { status: ABSENT }, 'c1')).toBeNull();
    expect(
      compareWithStored(stored, { status: ABSENT, notes: 'certificat médical' }, 'c1'),
    ).toBeNull();
  });

  it('writes only what differs, and remembers the previous status and author', () => {
    expect(compareWithStored(stored, { status: LATE }, 'c1')).toEqual({
      data: { status: LATE },
      trace: { studentId: 's1', from: ABSENT, to: LATE, previousAuthorId: 'teacher' },
    });
  });

  it('names a changed note without quoting it', () => {
    expect(compareWithStored(stored, { status: ABSENT, notes: null }, 'c1')).toEqual({
      data: { notes: null },
      trace: {
        studentId: 's1',
        from: ABSENT,
        to: ABSENT,
        previousAuthorId: 'teacher',
        noteChanged: true,
      },
    });
  });

  it('treats an empty note as no note', () => {
    expect(compareWithStored({ ...stored, notes: null }, { notes: '  ' }, 'c1')).toBeNull();
  });

  it('moves the line to the class that now takes the roll', () => {
    expect(compareWithStored(stored, { status: ABSENT }, 'c2')).toMatchObject({
      data: { classId: 'c2' },
      trace: { previousClassId: 'c1' },
    });
  });
});
