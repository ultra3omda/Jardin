import { describe, expect, it } from 'vitest';

import { changedFields, onceSaved, onlyChanged } from './changed-fields';

const OPENED = {
  allergies: 'Arachides',
  notes: '',
  temperature: undefined as number | null | undefined,
  dishIds: ['d1', 'd2'],
};

describe('changedFields', () => {
  it('names the fields that no longer say what the form was opened with', () => {
    expect(changedFields(OPENED, { ...OPENED, notes: 'Lunettes', temperature: 38 })).toEqual([
      'notes',
      'temperature',
    ]);
  });

  it('sees a field that was emptied', () => {
    expect(changedFields(OPENED, { ...OPENED, allergies: '' })).toEqual(['allergies']);
  });

  it('takes a field left empty for what it is, however the form writes it', () => {
    expect(changedFields(OPENED, { ...OPENED, temperature: null })).toEqual([]);
  });

  it('compares what a list holds, not the list itself', () => {
    expect(changedFields(OPENED, { ...OPENED, dishIds: ['d1', 'd2'] })).toEqual([]);
    expect(changedFields(OPENED, { ...OPENED, dishIds: ['d1'] })).toEqual(['dishIds']);
    expect(changedFields(OPENED, { ...OPENED, dishIds: ['d1', 'd3'] })).toEqual(['dishIds']);
  });

  it('keeps apart zero, false and nothing', () => {
    const stored: { hours: number | null; active: boolean | null } = { hours: null, active: null };
    expect(changedFields(stored, { hours: 0, active: false })).toEqual(['hours', 'active']);
  });
});

describe('onceSaved', () => {
  it('shows what is kept now, with what was typed since it was sent', () => {
    const sent = { firstName: ' Amira', lastName: 'Ben Ali', phone: '' };
    const kept = { firstName: 'Amira', lastName: 'Ben Ali Trabelsi', phone: '' };

    expect(onceSaved(kept, sent, sent)).toEqual(kept);
    expect(onceSaved(kept, sent, { ...sent, phone: '22 333 444' })).toEqual({
      ...kept,
      phone: '22 333 444',
    });
  });
});

describe('onlyChanged', () => {
  it('keeps of what is about to be sent the fields that were changed', () => {
    const input = { allergies: '', notes: 'Lunettes', temperature: null };
    expect(onlyChanged(input, ['notes', 'temperature'])).toEqual({
      notes: 'Lunettes',
      temperature: null,
    });
  });
});
