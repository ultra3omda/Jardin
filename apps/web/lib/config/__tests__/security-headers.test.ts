import { describe, expect, it } from 'vitest';
import { buildSecurityHeaders, isHttpsDeployment } from '../../../security-headers.mjs';

type Header = { key: string; value: string };

function valueOf(headers: Header[], key: string): string | undefined {
  return headers.find((header) => header.key === key)?.value;
}

type PolicyOptions = Partial<Parameters<typeof buildSecurityHeaders>[0]>;

/** The policy of a production build, as { directive: sources }. */
function policy(options: PolicyOptions = {}): Record<string, string[]> {
  const headers = buildSecurityHeaders({ httpsDeployment: true, ...options });
  const csp = valueOf(headers, 'Content-Security-Policy') ?? '';
  return Object.fromEntries(
    csp.split('; ').map((directive) => {
      const [name = '', ...sources] = directive.split(' ');
      return [name, sources];
    }),
  );
}

/** Host matching as browsers do it: `*.host` covers every depth of subdomain. */
function allows(sources: string[] = [], url: string): boolean {
  const { protocol, hostname } = new URL(url);
  return sources.some((source) => {
    if (source === protocol) return true;
    const [scheme, host] = source.split('://');
    if (!host || `${scheme}:` !== protocol) return false;
    return host.startsWith('*.') ? hostname.endsWith(host.slice(1)) : hostname === host;
  });
}

describe('buildSecurityHeaders', () => {
  it('emits HSTS and upgrade-insecure-requests on an HTTPS deployment', () => {
    const headers = buildSecurityHeaders({ httpsDeployment: true });

    expect(valueOf(headers, 'Strict-Transport-Security')).toBe(
      'max-age=63072000; includeSubDomains',
    );
    expect(valueOf(headers, 'Content-Security-Policy')).toContain('upgrade-insecure-requests');
  });

  it('omits both off HTTPS (local dev, Playwright over http)', () => {
    const headers = buildSecurityHeaders({ httpsDeployment: false });

    expect(valueOf(headers, 'Strict-Transport-Security')).toBeUndefined();
    expect(valueOf(headers, 'Content-Security-Policy')).not.toContain('upgrade-insecure-requests');
  });

  it('always emits the framing and sniffing protections', () => {
    const headers = buildSecurityHeaders({ httpsDeployment: false });

    expect(valueOf(headers, 'X-Frame-Options')).toBe('DENY');
    expect(valueOf(headers, 'X-Content-Type-Options')).toBe('nosniff');
    expect(valueOf(headers, 'Content-Security-Policy')).toContain("frame-ancestors 'none'");
  });

  it('keeps the API and websocket origins reachable from the browser', () => {
    const connect = policy()['connect-src'];

    expect(connect).toContain("'self'");
    expect(allows(connect, 'https://api.klasso.tn/api/health')).toBe(true);
    expect(allows(connect, 'wss://api.klasso.tn/socket.io/')).toBe(true);
  });
});

describe('Content-Security-Policy', () => {
  it('reaches the API the site was built with, live messages included', () => {
    const connect = policy({ apiUrl: 'http://localhost:4000/api' })['connect-src'];

    expect(connect).toContain('http://localhost:4000');
    expect(connect).toContain('ws://localhost:4000');
    for (const absent of [undefined, '', 'not-an-address']) {
      expect(policy({ apiUrl: absent })).toEqual(policy());
    }
  });

  it('lets the browser upload a file to storage with a signed link', () => {
    // The bucket name comes first in the host: an exact account host would not match.
    const signedPut =
      'https://assets.0123abcd.r2.cloudflarestorage.com/photo.jpg?X-Amz-Signature=x';

    expect(allows(policy()['connect-src'], signedPut)).toBe(true);
  });

  it('shows stored images and the preview of a file being chosen', () => {
    const images = policy()['img-src'];

    expect(allows(images, 'https://pub-0123abcd.r2.dev/tenants/logo.png')).toBe(true);
    expect(allows(images, 'https://klasso.tn/demo/logo-ecole.png')).toBe(true);
    expect(allows(images, 'https://assets.klasso.tn/logo.png')).toBe(true);
    expect(allows(images, 'blob:https://klasso.tn/8f0c')).toBe(true);
    expect(images).toContain('data:');
  });

  it('loads the anti-spam widget: its script and its frame', () => {
    const { 'script-src': scripts, 'frame-src': frames } = policy();
    const widget = 'https://challenges.cloudflare.com/turnstile/v0/api.js';

    expect(allows(scripts, widget)).toBe(true);
    expect(allows(frames, widget)).toBe(true);
    expect(frames).not.toContain("'none'");
  });

  it('reports errors to the Sentry project of the build, and to no other', () => {
    const sentryDsn = 'https://publickey@o42.ingest.de.sentry.io/4507';

    expect(policy({ sentryDsn })['connect-src']).toContain('https://o42.ingest.de.sentry.io');
    expect(JSON.stringify(policy({ sentryDsn }))).not.toContain('publickey');
    for (const absent of [undefined, '', 'not-a-dsn', 'http://k@sentry.example/1']) {
      expect(JSON.stringify(policy({ sentryDsn: absent }))).not.toContain('sentry');
    }
  });

  it('opens nothing the product does not use', () => {
    const everything = Object.values(policy()).flat();

    expect(everything).not.toContain('https:');
    expect(everything.join(' ')).not.toMatch(/vercel|gstatic|unsplash|\s\*\s/);
    expect(allows(policy()['img-src'], 'https://elsewhere.example/pixel.gif')).toBe(false);
    expect(allows(policy()['connect-src'], 'https://anything.vercel.app/collect')).toBe(false);
  });

  it('allows eval for the development server only', () => {
    expect(policy()['script-src']).not.toContain("'unsafe-eval'");
    expect(policy({ development: true })['script-src']).toContain("'unsafe-eval'");
  });
});

describe('isHttpsDeployment', () => {
  it.each([
    [{ VERCEL: '1' }, true],
    [{ HTTPS_DEPLOYMENT: '1' }, true],
    [{}, false],
    [{ HTTPS_DEPLOYMENT: '0' }, false],
    [{ VERCEL: '' }, false],
  ])('isHttpsDeployment(%o) is %s', (env, expected) => {
    expect(isHttpsDeployment(env)).toBe(expected);
  });
});
