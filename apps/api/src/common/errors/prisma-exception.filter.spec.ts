import {
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as Sentry from '@sentry/nestjs';
import { SentryGlobalFilter } from '@sentry/nestjs/setup';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaExceptionFilter } from './prisma-exception.filter';

vi.mock('@sentry/nestjs', () => ({ captureException: vi.fn() }));

const known = (code: string, meta?: Record<string, unknown>): Error =>
  new Prisma.PrismaClientKnownRequestError(`secret table name in ${code}`, {
    code,
    clientVersion: 'test',
    meta,
  });

const ERRORS: Record<string, () => Error> = {
  duplicate: () => known('P2002', { target: ['tenantId', 'email'] }),
  missing: () => known('P2025'),
  reference: () => known('P2003', { field_name: 'studentId' }),
  long: () => known('P2000'),
  busy: () => known('P2024'),
  other: () => known('P2010', { modelName: 'Student' }),
  invalid: () =>
    new Prisma.PrismaClientValidationError('Invalid value for argument `category`', {
      clientVersion: 'test',
    }),
  http: () => new NotFoundException({ code: 'STUDENT_NOT_FOUND' }),
  bug: () => new Error('something private'),
};

@Controller('boom')
class BoomController {
  @Get(':kind')
  boom(@Param('kind') kind: string): never {
    throw ERRORS[kind]();
  }
}

// Same registration order as AppModule: the catch-all first, the specific one after.
@Module({
  controllers: [BoomController],
  providers: [
    { provide: APP_FILTER, useClass: SentryGlobalFilter },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
class BoomModule {}

describe('PrismaExceptionFilter', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [BoomModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
  });

  beforeEach(() => {
    vi.mocked(Sentry.captureException).mockClear();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['duplicate', 409, 'ALREADY_EXISTS'],
    ['missing', 404, 'NOT_FOUND'],
    ['reference', 409, 'REFERENCE_CONFLICT'],
    ['long', 400, 'VALUE_TOO_LONG'],
    ['busy', 503, 'TEMPORARILY_UNAVAILABLE'],
    ['invalid', 400, 'INVALID_INPUT'],
  ])('answers %s with %i %s', async (kind, status, code) => {
    const response = await request(app.getHttpServer()).get(`/boom/${kind}`);

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ statusCode: status, code });
    expect(typeof response.body.message).toBe('string');
  });

  it('says which field is already used, without the tenant', async () => {
    const response = await request(app.getHttpServer()).get('/boom/duplicate');

    expect(response.body.fields).toEqual(['email']);
  });

  it('never shows the database message', async () => {
    for (const kind of Object.keys(ERRORS)) {
      const response = await request(app.getHttpServer()).get(`/boom/${kind}`);

      expect(JSON.stringify(response.body)).not.toMatch(/secret|argument|private/);
    }
  });

  it.each([
    ['other', { 'database.error': 'P2010', 'database.model': 'Student' }],
    ['busy', { 'database.error': 'P2024' }],
    ['invalid', { 'database.error': 'invalid input' }],
  ])('reports %s by its code, since its words are withheld', async (kind, tags) => {
    await request(app.getHttpServer()).get(`/boom/${kind}`);

    expect(vi.mocked(Sentry.captureException).mock.calls).toEqual([[expect.any(Error), { tags }]]);
  });

  it('does not report a mistake of the person', async () => {
    await request(app.getHttpServer()).get('/boom/duplicate');

    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('leaves the other errors alone', async () => {
    const http = await request(app.getHttpServer()).get('/boom/http');
    const bug = await request(app.getHttpServer()).get('/boom/bug');
    const other = await request(app.getHttpServer()).get('/boom/other');

    expect(http.status).toBe(404);
    expect(http.body.code).toBe('STUDENT_NOT_FOUND');
    expect(bug.status).toBe(500);
    expect(other.status).toBe(500);
  });
});
