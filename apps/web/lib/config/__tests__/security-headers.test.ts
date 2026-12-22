import { describe, expect, it } from 'vitest';
import { buildSecurityHeaders, isHttpsDeployment } from '../../../security-headers.mjs';

type Header = { key: string; value: string };

function valueOf(headers: Header[], key: string): string | undefined {
  return headers.find((header) => header.key === key)?.value;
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
    const csp = valueOf(buildSecurityHeaders({ httpsDeployment: true }), 'Content-Security-Policy');

    expect(csp).toContain('https://*.klasso.tn');
    expect(csp).toContain('wss://*.klasso.tn');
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
