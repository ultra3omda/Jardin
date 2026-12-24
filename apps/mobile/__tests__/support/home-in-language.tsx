import type { ReactElement } from 'react';

import { TranslatedUi } from '@/components/ui/translated-ui';
import type { DashboardOverview } from '@/lib/api/dashboard';
import { openSession } from '@/lib/auth/session';
import type { AuthUser, TenantType } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { sessionOf } from '@/lib/test-utils/sessions';
import { openFor, type Routes } from './in-language';

/** Somebody whose name is written in Arabic, as everything else on their screen. */
export const named = (user: AuthUser): AuthUser => ({
  ...user,
  firstName: 'أمل',
  lastName: 'الطرابلسي',
});

/** What the API says of the day. */
export const answering = (overview: DashboardOverview): Routes => ({
  'GET /api/dashboard/overview': () => json(200, overview),
});

export const openIn = (
  language: string,
  user: AuthUser,
  type: TenantType,
  page: ReactElement,
  routes: Routes,
) => openFor({ language, user, school: { type } }, page, routes);

/** The same for the people of Klasso, who belong to no school. */
export async function openWithoutSchool(
  language: string,
  user: AuthUser,
  page: ReactElement,
  routes: Routes,
): Promise<Screen> {
  installFakeApi(routes);
  await i18n.changeLanguage(language);
  await openSession(sessionOf(user, 'current'));
  return render(
    <WithQueries>
      <TranslatedUi>{page}</TranslatedUi>
    </WithQueries>,
  );
}

export function expectArabic(screen: Screen, ...texts: string[]): void {
  for (const text of texts) expect(screen.texts().join('\n')).toContain(text);
  expect(latinWordsOn(screen)).toEqual([]);
}

/** A number and its unit are kept together by a space that cannot be cut: read as a plain one. */
const plain = (text: string) => text.replace(/\s/g, ' ');

export const read = (screen: Screen) => screen.texts().map(plain);

/** The cards and the buttons that have a name of their own, as they are heard. */
export const heard = (screen: Screen) =>
  screen
    .allByRole('button')
    .flatMap(({ props }) =>
      typeof props.accessibilityLabel === 'string' ? [plain(props.accessibilityLabel)] : [],
    );
