import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsOptional, validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { IsJsonBoolean } from './is-json-boolean';

class Change {
  @IsOptional()
  @IsJsonBoolean()
  isActive?: boolean;
}

/** Reads a body the way the validation pipe does. */
function read(body: object): { change: Change; isValid: boolean } {
  const change = plainToInstance(Change, body, { enableImplicitConversion: true });
  return { change, isValid: validateSync(change).length === 0 };
}

describe('IsJsonBoolean', () => {
  it.each([true, false])('accepts %s', (isActive) => {
    expect(read({ isActive })).toEqual({ change: { isActive }, isValid: true });
  });

  it.each(['false', 'true', '', '0', 0, 1, {}])('refuses %j', (isActive) => {
    expect(read({ isActive }).isValid).toBe(false);
  });

  it('accepts a body that does not mention it', () => {
    expect(read({}).isValid).toBe(true);
  });
});
