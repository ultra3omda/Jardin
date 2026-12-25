import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';

import { pinoHttp } from 'pino-http';
import { describe, expect, it } from 'vitest';

import { httpLog } from './http-log';

/** What production writes about a request, once it was answered or given up. */
async function written(
  answer: (response: ServerResponse) => void,
  { path = '/api/report?search=Yassine', ...visit }: RequestInit & { path?: string } = {},
): Promise<string> {
  const lines: string[] = [];
  const output = new Writable({
    write(line, _encoding, done) {
      lines.push(String(line));
      done();
    },
  });
  const log = pinoHttp(httpLog(true), output);
  const server = createServer();
  const over = new Promise((closed) => {
    server.on('request', (request, response) => {
      log(request, response);
      response.on('close', closed);
      answer(response);
    });
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  const { port } = server.address() as AddressInfo;
  try {
    await (await fetch(`http://127.0.0.1:${port}${path}`, visit)).text();
  } catch (error) {
    if (!visit.signal?.aborted) throw error;
  }
  await over;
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
      {
        headers: { authorization: 'Bearer opens-the-account', cookie: 'session=opens-the-account' },
      },
    );

    expect(line).toContain('"statusCode":200');
    expect(line).not.toContain('opens-the-account');
  });

  it('tells the browser of a visitor, never their address', async () => {
    const line = await written((response) => response.end(), {
      headers: {
        'user-agent': 'A browser',
        'x-forwarded-for': '203.0.113.7',
        'x-real-ip': '203.0.113.7',
      },
    });

    expect(JSON.parse(line)).toMatchObject({ req: { headers: { 'user-agent': 'A browser' } } });
    expect(line).not.toMatch(/203\.0\.113\.7|127\.0\.0\.1/);
  });

  it('says nothing of a health check that went well', async () => {
    const line = await written((response) => response.end('{"status":"ok"}'), { path: '/health' });

    expect(line).toBe('');
  });

  it('tells a health check that failed', async () => {
    const line = await written(
      (response) => {
        response.statusCode = 503;
        response.end();
      },
      { path: '/health' },
    );

    expect(JSON.parse(line)).toMatchObject({ req: { url: '/health' }, res: { statusCode: 503 } });
  });

  it('tells a health check that nobody waited for', async () => {
    const docker = new AbortController();
    const line = await written(() => docker.abort(), { path: '/health', signal: docker.signal });

    expect(JSON.parse(line)).toMatchObject({ req: { url: '/health' }, msg: 'request aborted' });
  });
});
