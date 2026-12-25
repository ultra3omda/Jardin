import { renderHook } from '@testing-library/react';
import { createElement, Fragment } from 'react';

import type { Locale } from '@/i18n';
import { inSchoolOf } from '@/lib/api/__tests__/fake-school-routes';
import type { TenantType } from '@/lib/auth/types';
import { inLocale } from '@/lib/test-utils/in-locale';

import { useHomeWords, type HomeWords } from '../use-home-words';

/** The words of somebody who reads the first screen of such a school in this language. */
export function wordsFor(school: TenantType, locale: Locale = 'fr'): HomeWords {
  inSchoolOf(school);
  const { result, unmount } = renderHook(() => useHomeWords(), {
    wrapper: ({ children }) => inLocale(createElement(Fragment, null, children), locale),
  });
  // The next school of the same test would change the words of this one.
  unmount();
  return result.current;
}
