import { devices, expect, test } from '@playwright/test';

import ar from '../messages/ar/index';
import en from '../messages/en/index';
import es from '../messages/es/index';
import fr from '../messages/fr/index';

/** The home page of the public site, in a real browser, in its four languages. */
const SITE = Object.entries({ fr, en, es, ar });

for (const [locale, { landing }] of SITE) {
  test(`The home page speaks ${locale} from top to bottom`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/${locale}`);

    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', locale);
    await expect(html).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(landing.hero.title);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      landing.schoolSegments.title,
      landing.schoolLife.title,
      landing.benefits.title,
      landing.dashboardMockup.title,
      landing.modules.title,
      landing.trust.title,
      landing.pricing.title,
      landing.faq.title,
      landing.ctaFinal.title,
      landing.demoForm.title,
      landing.footer.product,
      landing.footer.legalLinks.title,
      landing.footer.language,
    ]);
    expect(errors).toEqual([]);
  });

  test(`Search engines read the prices of /${locale} in the page they are given`, async ({
    request,
  }) => {
    const page = await (await request.get(`/${locale}`)).text();
    const [, block = '{}'] = /<script type="application\/ld\+json">([^<]*)</.exec(page) ?? [];

    const plans = Object.values(landing.pricing.tiers);
    expect(JSON.parse(block)['@graph']?.[1].offers).toMatchObject(
      plans.map(({ name, price }) => ({ name, price, priceCurrency: 'TND' })),
    );
  });

  test(`The first button of /${locale} leads to the demo form`, async ({ page }) => {
    await page.goto(`/${locale}`);
    await page
      .getByRole('main')
      .getByRole('link', { name: landing.hero.ctaPrimary })
      .first()
      .click();

    await expect(page).toHaveURL(new RegExp(`/${locale}#demo-form$`));
    await expect(page.getByRole('heading', { name: landing.demoForm.title })).toBeInViewport();
  });
}

test.describe('On a phone', () => {
  const { viewport, userAgent, hasTouch, isMobile } = devices['Pixel 7'];
  test.use({ viewport, userAgent, hasTouch, isMobile });

  for (const [locale] of SITE) {
    test(`/${locale} fits the width of the screen`, async ({ page }) => {
      await page.goto(`/${locale}`);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
});

test('A visitor who changes language stays on the home page', async ({ page }) => {
  await page.goto('/fr');
  await page.getByRole('link', { name: 'العربية' }).first().click();

  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(ar.landing.hero.title);
});
