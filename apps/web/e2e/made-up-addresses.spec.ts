import { expect, test } from '@playwright/test';

/**
 * Robots try addresses without end. Each one that Next took for a page would
 * be built, kept on the disk of the server, and answered with an error.
 */
test.describe('Addresses nobody was given', () => {
  for (const address of [
    '/wp-login.php',
    '/.env',
    '/a.b/login',
    '/a.b/legal/privacy',
    '/made-up/opengraph-image.png',
    '/fr/made-up.txt',
  ]) {
    test(`${address} is not a page`, async ({ request }) => {
      expect((await request.get(address)).status()).toBe(404);
    });
  }

  test('do not hide the picture shown when the site is shared', async ({ page, request }) => {
    await page.goto('/fr');
    const picture = await page.locator('meta[property="og:image"]').getAttribute('content');

    const answer = await request.get(new URL(picture!).pathname);

    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-type']).toBe('image/png');
  });
});
