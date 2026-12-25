import { expect, test } from '@playwright/test';

/**
 * Safari reads neither of these before 16.4, and refuses the whole script that holds one: on an
 * iPhone that stopped at iOS 15, the page would show and nothing on it would answer.
 */
const UNREAD = /\bstatic\s*\{|\(\?<[=!]/;

for (const page of ['/fr', '/ar/login']) {
  test(`every script of ${page} is read by an older iPhone`, async ({ request }) => {
    const html = await (await request.get(page)).text();
    const scripts = [...new Set(html.match(/\/_next\/static\/[^"\\]+\.js/g))];
    expect(scripts.length).toBeGreaterThan(5);

    const unread: string[] = [];
    for (const script of scripts) {
      if (UNREAD.test(await (await request.get(script)).text())) unread.push(script);
    }

    expect(unread).toEqual([]);
  });
}
