import type { ReactElement } from 'react';

import { TranslatedUi } from '@/components/ui/translated-ui';
import { endSession, openSession } from '@/lib/auth/session';
import type { AuthTenant, AuthUser } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { SCHOOL, TEACHER, sessionOf } from '@/lib/test-utils/sessions';

export type Routes = Parameters<typeof installFakeApi>[0];

export const DIRECTION: AuthUser = { ...TEACHER, id: 'user-direction', role: 'SCHOOL_ADMIN' };

/** What the button to try again says. */
export const RETRY_IN_ARABIC = 'إعادة المحاولة';

interface Reader {
  language: string;
  user: AuthUser;
  school?: Partial<AuthTenant>;
}

/** A screen as somebody sees it who reads the app in another language than French. */
export async function openFor(
  { language, user, school }: Reader,
  page: ReactElement,
  routes: Routes,
): Promise<Screen> {
  installFakeApi(routes);
  await i18n.changeLanguage(language);
  await openSession({
    ...sessionOf(user, 'current'),
    tenant: { ...SCHOOL, name: 'مدرسة الياسمين', ...school },
  });
  return render(
    <WithQueries>
      <TranslatedUi>{page}</TranslatedUi>
    </WithQueries>,
  );
}

/** Leaves the next test signed out, and in French like the device of the tests. */
export async function backToFrench(): Promise<void> {
  await endSession(null);
  await i18n.changeLanguage('fr');
  jest.useRealTimers();
}

function changed(routes: Routes, change: (body: unknown) => Response): Routes {
  return Object.fromEntries(
    Object.entries(routes).map(([route, answer]) => [
      route,
      async (call, nth) => change(await (await answer(call, nth)).json()),
    ]),
  );
}

/** The same school before anything is written in it: each list is empty. */
export function withNothing(routes: Routes): Routes {
  return changed(routes, (usual) => {
    if (Array.isArray(usual)) return json(200, []);
    const isList = typeof usual === 'object' && usual !== null && 'items' in usual;
    return json(200, isList ? { items: [], total: 0 } : usual);
  });
}

/** The same school when nothing can be loaded. */
export function outOfReach(routes: Routes): Routes {
  return changed(routes, () => json(400, {}));
}

/** A page of a list that goes on. */
export const pageOf = (...items: object[]) => json(200, { items, total: items.length + 1 });

/** A list that holds in one page. */
export const listOf = (...items: object[]) => json(200, { items, total: items.length });
