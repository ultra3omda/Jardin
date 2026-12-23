import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configuration } from './configuration';
import { parseTrustProxy } from './trust-proxy';

const CLIENT_ADDRESS = '203.0.113.7';
const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

/** A real Express app that reports the client address it resolved. */
function buildApp(trustProxy: false | string[]) {
  const app = express();
  app.set('trust proxy', trustProxy);
  app.get('/ip', (req, res) => {
    res.json({ ip: req.ip });
  });
  return app;
}

describe('parseTrustProxy', () => {
  it('trusts no proxy when the setting is absent', () => {
    expect(parseTrustProxy(undefined)).toBe(false);
  });

  it('trusts no proxy when the setting is blank', () => {
    expect(parseTrustProxy('  ')).toBe(false);
  });

  it('accepts the named private ranges', () => {
    expect(parseTrustProxy('loopback, uniquelocal')).toEqual(['loopback', 'uniquelocal']);
    expect(parseTrustProxy('linklocal')).toEqual(['linklocal']);
  });

  it('accepts addresses and CIDR blocks, IPv4 and IPv6', () => {
    expect(parseTrustProxy('10.0.0.0/8,fd00::/8')).toEqual(['10.0.0.0/8', 'fd00::/8']);
    expect(parseTrustProxy('172.18.0.1, ::1')).toEqual(['172.18.0.1', '::1']);
  });

  it.each(['true', '1', 'n-importe-quoi', '10.0.0.0/33', 'fd00::/129', '10.0.0.0/', 'loopback,,'])(
    'refuses %j, which would trust everyone or means nothing',
    (raw) => {
      expect(() => parseTrustProxy(raw)).toThrow(/TRUST_PROXY/);
    },
  );

  it.each([
    '0.0.0.0/0',
    '::/0',
    '10.0.0.0/7',
    '::/1',
    'fc00::/6',
    '::ffff:10.0.0.0/8',
    '::ffff:a00:0/104',
    '0:0:0:0:0:ffff:a00:0/104',
  ])('refuses %j, a block wide enough to cover public addresses', (raw) => {
    expect(() => parseTrustProxy(raw)).toThrow(/TRUST_PROXY/);
  });

  it.each(['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7', 'fd00::/8', 'uniquelocal'])(
    'accepts %j, and Express then trusts a private proxy but not a public one',
    async (raw) => {
      const app = buildApp(parseTrustProxy(`loopback,${raw}`));

      const response = await request(app)
        .get('/ip')
        .set('X-Forwarded-For', `8.8.8.8, ${CLIENT_ADDRESS}`);

      expect(response.body.ip).toBe(CLIENT_ADDRESS);
    },
  );
});

describe('client address behind a trusted proxy', () => {
  it('takes the address the proxy reports', async () => {
    const app = buildApp(parseTrustProxy('loopback'));

    const response = await request(app).get('/ip').set('X-Forwarded-For', CLIENT_ADDRESS);

    expect(response.body.ip).toBe(CLIENT_ADDRESS);
  });

  it('ignores an entry the client forged ahead of the proxy one', async () => {
    const app = buildApp(parseTrustProxy('loopback'));

    const response = await request(app)
      .get('/ip')
      .set('X-Forwarded-For', `6.6.6.6, ${CLIENT_ADDRESS}`);

    expect(response.body.ip).toBe(CLIENT_ADDRESS);
  });

  it('ignores the header entirely when no proxy is trusted', async () => {
    const app = buildApp(parseTrustProxy(undefined));

    const response = await request(app).get('/ip').set('X-Forwarded-For', CLIENT_ADDRESS);

    expect(LOOPBACK_ADDRESSES).toContain(response.body.ip);
  });
});

describe('configuration().trustProxy', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('trusts no proxy by default', () => {
    vi.stubEnv('TRUST_PROXY', '');

    expect(configuration().trustProxy).toBe(false);
  });

  it('reads TRUST_PROXY', () => {
    vi.stubEnv('TRUST_PROXY', 'loopback,uniquelocal');

    expect(configuration().trustProxy).toEqual(['loopback', 'uniquelocal']);
  });

  it('fails at load time on a value that would trust everyone', () => {
    vi.stubEnv('TRUST_PROXY', 'true');

    expect(() => configuration()).toThrow(/TRUST_PROXY/);
  });
});
