import { test, expect } from '@playwright/test';

/**
 * Asserts the hardened security headers are served. `upgrade-insecure-requests`
 * and HSTS need a real HTTPS origin and are intentionally absent on the
 * http://localhost E2E origin, so they are NOT asserted here.
 */
test.describe('Security headers', () => {
  test('serves CSP + standard hardening headers on every response', async ({ page }) => {
    const response = await page.goto('/fr');
    expect(response).not.toBeNull();
    const headers = response!.headers();

    const csp = headers['content-security-policy'];
    expect(csp, 'CSP header present').toBeTruthy();
    for (const directive of [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
    ]) {
      expect(csp, `CSP contains "${directive}"`).toContain(directive);
    }

    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toContain('geolocation=()');
  });

  test('lets the browser upload to signed storage links and nowhere else', async ({ page }) => {
    // Both hosts would answer: only the policy can make a request fail.
    await page.route(/r2\.cloudflarestorage\.com|elsewhere\.example/, (route) =>
      route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'PUT' },
      }),
    );
    await page.goto('/fr');
    const upload = (url: string) =>
      page.evaluate(
        (target) =>
          fetch(target, { method: 'PUT', body: 'photo' }).then(
            (res) => res.ok,
            () => false,
          ),
        url,
      );

    expect(await upload('https://assets.account.r2.cloudflarestorage.com/photo.png')).toBe(true);
    expect(await upload('https://elsewhere.example/photo.png')).toBe(false);
  });

  test('lets the browser keep the pictures for a day, instead of asking on every page', async ({
    request,
  }) => {
    for (const picture of [
      '/demo/logo-ecole.png',
      '/captures/tableau-fr-800.webp',
      '/illustrations/aucun-message-320.webp',
    ]) {
      const answer = await request.get(picture);

      expect(answer.status(), picture).toBe(200);
      expect(answer.headers()['cache-control'], picture).toBe('public, max-age=86400');
    }
  });

  test('does not open an image converter to the public', async ({ request }) => {
    const convert = await request.get('/_next/image?url=%2Fdemo%2Flogo-ecole.png&w=640&q=75');

    expect(convert.status()).toBe(404);
  });
});
