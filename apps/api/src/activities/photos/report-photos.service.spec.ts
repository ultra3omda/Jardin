import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { JPEG, PNG } from '../../../test/support/pictures';
import { ReportPhotosService } from './report-photos.service';

const LIMITS = { photoBytes: 10_000, reportBytes: 100_000, milliseconds: 400 };

function sendWithoutEnd(response: ServerResponse): void {
  response.write(Buffer.alloc(4_000));
  const timer = setInterval(() => response.write(Buffer.alloc(4_000)), 5);
  response.once('close', () => clearInterval(timer));
}

const FILES: Record<string, (response: ServerResponse) => void> = {
  '/a.jpg': (response) => response.end(JPEG),
  '/b.png': (response) => response.end(PNG),
  '/heavy.jpg': sendWithoutEnd,
  '/slow.jpg': (response) => response.write(JPEG.subarray(0, 50)),
  '/moved.jpg': (response) => response.writeHead(302, { location: '/a.jpg?moved' }).end(),
  '/page.jpg': (response) => response.end('<!doctype html>'),
};

describe('ReportPhotosService', () => {
  const photos = new ReportPhotosService();
  let server: Server;
  let storage: string;
  let asked: string[];
  let closed: string[];

  beforeAll(async () => {
    server = createServer((request, response) => {
      const path = request.url ?? '';
      asked.push(path);
      response.once('close', () => closed.push(path));
      const send = FILES[path] ?? ((missing: ServerResponse) => missing.writeHead(404).end());
      send(response);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    storage = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  beforeEach(() => {
    asked = [];
    closed = [];
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  const read = (names: string[], limits = LIMITS) =>
    photos.read(
      names.map((name) => `${storage}/${name}`),
      limits,
    );

  it('reads the photos in the order of the report', async () => {
    const files = await read(['b.png', 'a.jpg', 'b.png', 'a.jpg', 'a.jpg', 'b.png']);

    const kinds = files.map((file) => (file[0] === 0xff ? 'jpg' : 'png'));
    expect(kinds).toEqual(['png', 'jpg', 'png', 'jpg', 'jpg', 'png']);
  });

  it.each(['gone.jpg', 'page.jpg', 'slow.jpg', 'heavy.jpg'])(
    'leaves out %s and keeps the others',
    async (name) => {
      expect(await read([name, 'a.jpg'])).toHaveLength(1);
      expect(asked).toEqual([`/${name}`, '/a.jpg']);
    },
  );

  it('leaves out a photo that has moved, without following it', async () => {
    expect(await read(['moved.jpg'])).toEqual([]);
    expect(asked).toEqual(['/moved.jpg']);
  });

  it('stops receiving a photo as soon as it is too heavy', async () => {
    await read(['heavy.jpg'], { ...LIMITS, milliseconds: 60_000 });

    await expect.poll(() => closed).toEqual(['/heavy.jpg']);
  });

  it('leaves out what would take more memory than one report may', async () => {
    expect(await read(['a.jpg', 'a.jpg', 'a.jpg'], { ...LIMITS, reportBytes: 600 })).toHaveLength(
      2,
    );
  });

  it('gives all the photos of a report the same time, not each its own', async () => {
    const start = Date.now();

    await read(Array.from({ length: 12 }, () => 'slow.jpg'));

    expect(Date.now() - start).toBeLessThan(2 * LIMITS.milliseconds);
  });
});
