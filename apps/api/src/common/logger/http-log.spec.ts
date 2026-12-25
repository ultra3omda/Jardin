import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';

import { pinoHttp } from 'pino-http';
import { describe, expect, it } from 'vitest';

import { httpLog } from './http-log';

/** What production writes about a request, once it was answered. */
async function written(
  answer: (response: ServerResponse) => void,
  headers: Record<string, string> = {},
  path = '/api/report?search=Yassine',
): Promise<string> {
  const lines: string[] = [];
  const output = new Writable({
    write(line, _encoding, done) {
      lines.push(String(line));
      done();
    },
  });
  const log = pinoHttp(httpLog(true), output);
  const server = createServer((request, response) => {
    log(request, response);
    answer(response);
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const { port } = server.address() as AddressInfo;
  await (await fetch(`http://127.0.0.1:${port}${path}`, { headers })).text();
  await new Promise((closed) => server.close(closed));
  return lines.join('');
}

describe('httpLog', () => {
  it('tells what was asked for, and how it ended', async () => {
    const line = await written((response) => {
      response.statusCode = 404;
      response.setHeader('Content-Length', 4);
      response.end('gone');
    });

    expect(JSON.parse(line)).toMatchObject({
      req: { method: 'GET', url: '/api/report' },
      res: { statusCode: 404, headers: { 'content-length': 4 } },
    });
  });

  it('never tells whose file was opened', async () => {
    const line = await written((response) => {
      response.setHeader(
        'Content-Disposition',
        `inline; filename="bulletin_Yassine_Trabelsi.pdf"; filename*=UTF-8''bulletin_Yassine_Trabelsi.pdf`,
      );
      response.end('%PDF');
    });

    expect(line).toContain('"statusCode":200');
    expect(line).not.toMatch(/yassine|trabelsi/i);
  });

  it('never holds what opens an account', async () => {
    const line = await written(
      (response) => {
        response.setHeader('Set-Cookie', 'session=opens-the-account');
        response.end();
      },
      { authorization: 'Bearer opens-the-account', cookie: 'session=opens-the-account' },
    );

    expect(line).toContain('"statusCode":200');
    expect(line).not.toContain('opens-the-account');
  });

  it('tells the browser of a visitor, never their address', async () => {
    const line = await written((response) => response.end(), {
      'user-agent': 'A browser',
      'x-forwarded-for': '203.0.113.7',
      'x-real-ip': '203.0.113.7',
    });

    expect(JSON.parse(line)).toMatchObject({ req: { headers: { 'user-agent': 'A browser' } } });
    expect(line).not.toMatch(/203\.0\.113\.7|127\.0\.0\.1/);
  });

  it('says nothing of a health check that went well', async () => {
    expect(await written((response) => response.end('{"status":"ok"}'), {}, '/health')).toBe('');
  });

  it('tells a health check that failed', async () => {
    const line = await written(
      (response) => {
        response.statusCode = 503;
        response.end();
      },
      {},
      '/health',
    );

    expect(JSON.parse(line)).toMatchObject({ req: { url: '/health' }, res: { statusCode: 503 } });
  });
});
