import { holdFrenchSpaces } from '@ecole-saas/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppTexts } from '@/components/i18n/app-texts';
import type { Locale } from '@/i18n';
import requestConfig from '@/i18n/request';
import { MESSAGES } from '@/lib/test-utils/in-locale';

vi.mock('next-intl/server', () => ({ getRequestConfig: (configure: unknown) => configure }));

const QUESTION = 'Mot de passe oublié\u00a0?';

function Question() {
  return <p>{useTranslations('auth')('forgotten')}</p>;
}

/** Every text of an object, whatever its depth. */
const textsOf = (value: unknown): string[] =>
  typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(textsOf)
    : [String(value)];

afterEach(cleanup);

describe('the spaces of French punctuation', () => {
  it('are held in all the texts of the site, and nothing else changes', () => {
    const held = textsOf(holdFrenchSpaces(MESSAGES.fr));

    expect(held.filter((text) => / [:;?!»]|« /.test(text))).toEqual([]);
    expect(held.map((text) => text.replaceAll('\u00a0', ' '))).toEqual(
      textsOf(MESSAGES.fr).map((text) => text.replaceAll('\u00a0', ' ')),
    );
  });

  it('are held in what the server writes, in French alone', async () => {
    const textsFor = async (locale: Locale) => {
      const { messages } = await (
        requestConfig as unknown as (asked: object) => Promise<{ messages: typeof MESSAGES.fr }>
      )({
        requestLocale: Promise.resolve(locale),
      });
      return messages;
    };

    expect((await textsFor('fr')).auth.forgotten).toBe(QUESTION);
    expect(await textsFor('en')).toEqual(MESSAGES.en);
  });

  it('are held in what the browser asks for', async () => {
    render(
      <NextIntlClientProvider locale="fr" messages={{}}>
        <AppTexts loader={null}>
          <Question />
        </AppTexts>
      </NextIntlClientProvider>,
    );

    expect((await screen.findByText(/Mot de passe oublié/)).textContent).toBe(QUESTION);
  });
});
