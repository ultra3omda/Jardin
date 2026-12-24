import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';

import type { Locale } from '@/i18n';

import { inLocale } from './in-locale';

export * from './in-locale';

/** Shows a component in a language. Without it, `render` shows it in French. */
export function renderInLocale(ui: ReactElement, locale: Locale): RenderResult {
  return render(inLocale(ui, locale));
}
