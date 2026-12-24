import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { errorKind } from './error-kind';

describe('errorKind', () => {
  it('names a database error by its code, not by the row it quotes', () => {
    const err = new Prisma.PrismaClientKnownRequestError('Foreign key failed: Yassine Trabelsi', {
      code: 'P2003',
      clientVersion: 'test',
    });

    expect(errorKind(err)).toBe('PrismaClientKnownRequestError P2003');
  });

  it('names any other error by its class', () => {
    expect(errorKind(new TypeError('fetch failed for leila@example.tn'))).toBe('TypeError');
    expect(errorKind('leila@example.tn')).toBe('string');
  });
});
