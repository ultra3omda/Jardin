import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';

import type { Locale } from '@/i18n';
import { inLocale } from '@/lib/test-utils/in-locale';
import { browserTab } from './fake-school-api';

/** Shows a screen of the back-office in a new browser tab, in French unless told otherwise. */
export function renderScreen(screen: ReactElement, locale: Locale = 'fr'): RenderResult {
  return render(inLocale(screen, locale), { wrapper: browserTab() });
}
