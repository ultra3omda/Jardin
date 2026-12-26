import { cleanup, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Locale } from '@/i18n';
import {
  closeSchool,
  fakeSchoolApi,
  Refusal,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { AuthTenant, TenantType, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { latinWords } from './in-locale';

type Routes = Parameters<typeof fakeSchoolApi>[0];

export interface PageInArabic {
  role: UserRole;
  /** The page, made anew for each test. */
  page: () => ReactElement;
  /** What the API answers, with Arabic names: whatever is Latin on the page is then a text of ours. */
  routes: Routes;
  /** Goes further into the page before it is read: opens a window, chooses a tab… */
  open?: (user: UserEvent) => Promise<unknown>;
  /** For a step that needs nothing from the API: taken as well when it is empty or does not answer. */
  opensAnyway?: boolean;
  /** What a school without anything yet answers, when it is not every list empty. */
  nothing?: Routes;
  /** Left out for what a kindergarten never sees, such as marks. */
  inKindergarten?: boolean;
}

/** The same answer, with every list empty. */
function emptied(value: unknown): unknown {
  if (Array.isArray(value)) return [];
  if (typeof value !== 'object' || value === null || value instanceof Refusal) return value;
  const empty = ([key, child]: [string, unknown]) => [
    key,
    Array.isArray(child) ? [] : key === 'total' ? 0 : child,
  ];
  return Object.fromEntries(Object.entries(value).map(empty));
}

const answering = (routes: Routes, change: (answer: Routes[string]) => Routes[string]): Routes =>
  Object.fromEntries(Object.entries(routes).map(([path, answer]) => [path, change(answer)]));

/** Once nothing is being loaded any more. */
async function settled(): Promise<void> {
  await waitFor(() =>
    expect(document.querySelector('[aria-busy="true"], [class*="animate-pulse"]')).toBeNull(),
  );
}

async function show(
  { role, page, open }: PageInArabic,
  routes: Routes,
  { locale = 'ar', type = 'PRIMARY_SCHOOL' }: { locale?: Locale; type?: TenantType } = {},
): Promise<void> {
  signIn(role);
  useAuthStore.setState({
    tenant: { type, name: 'مدرسة النور', timezone: 'Africa/Tunis' } as AuthTenant,
  });
  fakeSchoolApi(routes);
  renderScreen(page(), locale);
  await settled();
  if (open) await open(userEvent.setup());
  await settled();
  // A page that broke is empty, and an empty page has nothing left in French.
  expect(document.body.textContent).not.toBe('');
}

/** The words of a school that a kindergarten does not use. */
const SCHOOL_WORDS = /(?<!\p{L})(élèves?|classes?|enseignants?)(?!\p{L})/giu;

function wordsOfTheSchool(): string[] {
  const labels = Array.from(document.querySelectorAll('[aria-label], [placeholder]'), (node) =>
    [node.getAttribute('aria-label'), node.getAttribute('placeholder')].join(' '),
  );
  return [document.body.textContent, ...labels].join(' ').match(SCHOOL_WORDS) ?? [];
}

/**
 * Reads a page as somebody who chose Arabic: with something on it, with nothing, and when the
 * API does not answer. Whatever is still written in Latin letters is a text left in a component.
 * Then reads it in French as a kindergarten, which has no « élèves » and no « classes ».
 */
export function readsInArabic(name: string, page: PageInArabic): void {
  const withoutData = page.opensAnyway ? page : { ...page, open: undefined };

  describe(`${name}, in Arabic`, () => {
    afterEach(() => {
      cleanup();
      closeSchool();
      vi.useRealTimers();
    });

    it('with something to show', async () => {
      await show(page, page.routes);
      expect(latinWords(document.body).join(' ')).toBe('');
    });

    it('with nothing to show', async () => {
      const nothing = answering(
        page.routes,
        (answer) => async (url, init) => emptied(await answer(url, init)),
      );
      await show(withoutData, { ...nothing, ...page.nothing });
      expect(latinWords(document.body).join(' ')).toBe('');
    });

    it('when the API does not answer', async () => {
      await show(
        withoutData,
        answering(page.routes, () => () => refuse(503)),
      );
      expect(latinWords(document.body).join(' ')).toBe('');
    });

    it.runIf(page.inKindergarten !== false)('with the words of a kindergarten', async () => {
      await show(page, page.routes, { locale: 'fr', type: 'KINDERGARTEN' });
      expect(wordsOfTheSchool()).toEqual([]);
    });
  });
}
