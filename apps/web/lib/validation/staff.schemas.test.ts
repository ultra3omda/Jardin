import { describe, it, expect } from 'vitest';
import { createStaffSchema, editStaffSchema } from './staff.schemas';

describe('createStaffSchema', () => {
  it('accepts a valid payload', () => {
    expect(
      createStaffSchema.safeParse({ firstName: 'Amine', lastName: 'Ben Salah', email: 'amine@example.com' })
        .success,
    ).toBe(true);
  });

  it('rejects an empty first name', () => {
    expect(createStaffSchema.safeParse({ firstName: '', lastName: 'X', email: 'a@b.co' }).success).toBe(false);
  });

  it('rejects an invalid email', () => {
    expect(createStaffSchema.safeParse({ firstName: 'A', lastName: 'B', email: 'nope' }).success).toBe(false);
  });

  it('rejects names longer than 100 chars', () => {
    expect(
      createStaffSchema.safeParse({ firstName: 'a'.repeat(101), lastName: 'B', email: 'a@b.co' }).success,
    ).toBe(false);
  });
});

describe('editStaffSchema', () => {
  const names = { firstName: 'A', lastName: 'B', phone: '' };

  it.each([
    [true, 'a@b.co', true],
    [true, '', false],
    [true, 'nope', false],
    [false, 'a@b.co', true],
    [false, '', true],
    [false, 'nope', false],
  ])('when the account has an address: %s, "%s" is taken: %s', (hasEmail, email, isTaken) => {
    expect(editStaffSchema({ hasEmail }).safeParse({ ...names, email }).success).toBe(isTaken);
  });

  it('rejects a missing last name', () => {
    const typed = { firstName: 'A', email: 'a@b.co', phone: '' };
    expect(editStaffSchema({ hasEmail: true }).safeParse(typed).success).toBe(false);
  });
});
