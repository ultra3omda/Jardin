import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';

import fr from '@/messages/fr/index';
import { browserTab } from './fake-school-api';

/** Shows a screen of the back-office in French, in a new browser tab. */
export function renderScreen(screen: ReactElement): void {
  render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      {screen}
    </NextIntlClientProvider>,
    { wrapper: browserTab() },
  );
}
