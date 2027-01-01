import { connect, type AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';

import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readRequestBodies } from './request-bodies';

const JSON_TYPE = 'application/json';
const FORM_TYPE = 'application/x-www-form-urlencoded';
const PUPIL = { name: 'Amel' };
const COMPRESSED = gzipSync(Buffer.from(JSON.stringify(PUPIL)));
/** Long enough for a server that is going to stop to have stopped. */
const SETTLED_MS = 300;

@Controller()
class Echo {
  @Post()
  @HttpCode(HttpStatus.OK)
  read(@Body() body: unknown) {
    return { body };
  }
}

describe('readRequestBodies', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [Echo] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    readRequestBodies(app);
    await app.listen(0, '127.0.0.1');
  });

  afterAll(() => app.close());

  const post = (type: string) => request(app.getHttpServer()).post('/').set('Content-Type', type);

  /** A body sent as it is, in several pieces: what no ordinary client does. */
  const sendInPieces = (pieces: Buffer[], waitMs: number): Promise<string> =>
    new Promise((resolve, reject) => {
      const { port } = app.getHttpServer().address() as AddressInfo;
      const length = pieces.reduce((sum, piece) => sum + piece.length, 0);
      let answer = '';
      const socket = connect(port, '127.0.0.1', () => {
        socket.write(
          `POST / HTTP/1.1\r\nHost: api\r\nContent-Type: ${JSON_TYPE}\r\n` +
            `Content-Encoding: gzip\r\nContent-Length: ${length}\r\n\r\n`,
        );
        pieces.forEach((piece, index) => setTimeout(() => socket.write(piece), index * waitMs));
        setTimeout(() => socket.destroy(), pieces.length * waitMs + SETTLED_MS);
      });
      socket.on('data', (chunk) => (answer += chunk.toString()));
      socket.on('close', () => resolve(answer.split('\r\n')[0] ?? ''));
      socket.on('error', reject);
    });

  it('reads what the pages and the phones send: JSON and forms', async () => {
    expect((await post(JSON_TYPE).send(PUPIL).expect(200)).body).toEqual({ body: PUPIL });
    expect((await post(FORM_TYPE).send('name=Amel').expect(200)).body).toEqual({ body: PUPIL });
  });

  it('refuses a compressed body without reading it', async () => {
    const { body } = await post(JSON_TYPE)
      .set('Content-Encoding', 'gzip')
      .send(COMPRESSED)
      .expect(415);

    expect(body).toMatchObject({ statusCode: 415 });
    await post(FORM_TYPE).set('Content-Encoding', 'gzip').send(COMPRESSED).expect(415);
  });

  it('goes on answering after a compressed body that continues once it was read', async () => {
    const padded = Buffer.concat([COMPRESSED, Buffer.alloc(4)]);

    expect(await sendInPieces([padded, Buffer.from('more')], 30)).toContain('415');

    await new Promise((resolve) => setTimeout(resolve, SETTLED_MS));
    expect((await post(JSON_TYPE).send(PUPIL).expect(200)).body).toEqual({ body: PUPIL });
  });
});
