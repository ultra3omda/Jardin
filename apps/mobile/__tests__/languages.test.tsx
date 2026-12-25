/** The frame of the app in the four languages: tabs, profile, dates and refusals. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { ConfirmDialog, Picker, ScheduleGrid } from '@klasso/ui-mobile';

import ProfileScreen from '@/app/(app)/profile';
import { MobileTabBar } from '@/components/tab-bar';
import { TranslatedUi } from '@/components/ui/translated-ui';
import { fetchApi } from '@/lib/api/client';
import { formatDay, formatLongDay, formatMoment } from '@/lib/api/school-day';
import { endSession, openSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import type { Locale } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { getTabsForRole } from '@/lib/tabs';
import { installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { PARENT, SCHOOL, sessionOf } from '@/lib/test-utils/sessions';

afterEach(async () => {
  await endSession(null);
  await i18n.changeLanguage('fr');
});

/** The bar of a parent, on the first tab. */
function ParentTabs() {
  const routes = getTabsForRole('PARENT').map(({ name }) => ({ key: name, name }));
  const navigation = { emit: () => ({ defaultPrevented: false }), navigate: jest.fn() };
  const history = [{ type: 'route', key: routes[0]!.key }];
  const state = { index: 0, routes, history };
  const props = { state, navigation } as unknown as BottomTabBarProps;
  return (
    <WithQueries>
      <MobileTabBar {...props} />
    </WithQueries>
  );
}

describe('the tabs', () => {
  it.each([
    ['fr', ['Accueil', 'Mon enfant', 'Vie scolaire', 'Messages', 'Notifs', 'Profil']],
    ['en', ['Home', 'My child', 'School life', 'Messages', 'Alerts', 'Profile']],
    ['es', ['Inicio', 'Mis hijos', 'Vida escolar', 'Mensajes', 'Avisos', 'Perfil']],
    ['ar', ['الرئيسية', 'أبنائي', 'الحياة المدرسية', 'الرسائل', 'الإشعارات', 'حسابي']],
  ])('are named in %s', async (language, names) => {
    installFakeApi({ 'GET /api/notifications/unread-count': () => json(200, { count: 0 }) });
    await openSession(sessionOf(PARENT, 'tabs'));
    await i18n.changeLanguage(language);

    const screen = await render(<ParentTabs />);

    expect(screen.texts()).toEqual(names);
    expect(screen.allByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual(names);
  });

  it('say which one is open, and how many notifications wait', async () => {
    installFakeApi({ 'GET /api/notifications/unread-count': () => json(200, { count: 12 }) });
    await openSession(sessionOf(PARENT, 'tabs'));

    const screen = await render(<ParentTabs />);

    expect(screen.texts()).toContain('9+');
    const tabs = screen.allByRole('tab');
    expect(tabs.map(({ props }) => props.accessibilityState as { selected: boolean })).toEqual([
      { selected: true },
      ...Array(5).fill({ selected: false }),
    ]);
    expect(tabs[4]!.props.accessibilityLabel).toBe('Notifs, 12 non lues');
  });
});

describe('the profile', () => {
  const ACCOUNT = 'PATCH /api/users/me';
  const MAILS_IN_FRENCH = 'Your emails and notifications arrive in French.';
  const savedIn = (locale: Locale) => json(200, { user: { ...PARENT, locale }, tenant: SCHOOL });

  async function openProfile() {
    await openSession(sessionOf(PARENT, 'profile'));
    return render(
      <WithQueries>
        <ProfileScreen />
      </WithQueries>,
    );
  }

  it('changes language at once', async () => {
    installFakeApi({ [ACCOUNT]: () => savedIn('en') });
    const screen = await openProfile();
    expect(screen.shows('Informations du compte')).toBe(true);

    await screen.press('English', 'radio');

    expect(screen.shows('Account details')).toBe(true);
    expect(screen.shows('Informations du compte')).toBe(false);
    await screen.press('Sign out');
    expect(screen.shows('Do you really want to sign out?')).toBe(true);
  });

  it('changes the language of the e-mails and notifications with it', async () => {
    const api = installFakeApi({ [ACCOUNT]: () => savedIn('en') });
    const screen = await openProfile();

    await screen.press('English', 'radio');

    expect(api.callsTo(ACCOUNT).map(({ body }) => body)).toEqual([{ locale: 'en' }]);
    expect(useAuthStore.getState().user?.locale).toBe('en');
    expect(screen.shows(MAILS_IN_FRENCH)).toBe(false);
  });

  it('says when they keep the former one, and tries again', async () => {
    let isRefused = true;
    installFakeApi({ [ACCOUNT]: () => (isRefused ? json(429, {}) : savedIn('en')) });
    const screen = await openProfile();

    await screen.press('English', 'radio');
    expect(screen.shows(MAILS_IN_FRENCH)).toBe(true);
    expect(screen.allByRole('alert')).toHaveLength(1);

    isRefused = false;
    await screen.press('Receive them in this language');
    expect(screen.shows(MAILS_IN_FRENCH)).toBe(false);
    expect(screen.allByRole('alert')).toHaveLength(0);
  });

  it('proposes the language of the phone to whoever never chose one', async () => {
    await i18n.changeLanguage('ar');
    const api = installFakeApi({ [ACCOUNT]: () => savedIn('ar') });
    const screen = await openProfile();
    expect(screen.shows('باللغة الفرنسية')).toBe(true);
    expect(api.calls).toHaveLength(0);

    await screen.press('استلامها بهذه اللغة');

    expect(api.callsTo(ACCOUNT).map(({ body }) => body)).toEqual([{ locale: 'ar' }]);
    expect(screen.shows('باللغة الفرنسية')).toBe(false);
  });
});

describe('the words that every screen shares', () => {
  it('are in the language chosen, down to the days of a timetable', async () => {
    await i18n.changeLanguage('es');

    const screen = await render(
      <TranslatedUi>
        <ConfirmDialog
          visible
          title="¿Eliminar?"
          message="…"
          onConfirm={jest.fn()}
          onCancel={jest.fn()}
        />
        <Picker label="Clase" value="" onChange={jest.fn()} options={[]} />
        <ScheduleGrid
          slots={[
            { id: '1', dayOfWeek: 1, periodStart: '08:00', periodEnd: '09:00', subject: 'Arte' },
          ]}
        />
      </TranslatedUi>,
    );

    ['Cancelar', 'Confirmar', 'Seleccionar…', 'Hora', 'Lun', 'Vie'].forEach((word) =>
      expect(screen.shows(word)).toBe(true),
    );
  });
});

describe('a day', () => {
  it.each([
    ['fr', /^jeudi 15 octobre 2026$/, '15/10/2026', 'jeudi 15 octobre 2026 à 14:30'],
    ['en', /^Thursday,? 15 October 2026$/, '15/10/2026', '15 October 2026 at 14:30'],
    ['es', /^jueves, 15 de octubre de 2026$/, '15/10/2026', 'a las 14:30'],
    ['ar', /^الخميس، 15 أكتوبر 2026$/, '15', 'على الساعة'],
  ])('is written in %s', async (language, long, short, moment) => {
    await i18n.changeLanguage(language);

    expect(formatLongDay('2026-10-15')).toMatch(long);
    expect(formatDay('2026-10-15')).toContain(short);
    expect(formatMoment('2026-10-15T13:30:00.000Z', 'Africa/Tunis')).toContain(moment);
  });
});

describe('a refusal of the server', () => {
  it.each([
    ['en', 'You do not have permission to do this.', 'The server cannot be reached.'],
    ['es', 'No tienes permiso para realizar esta acción.', 'No se puede conectar con el servidor.'],
    ['ar', 'ليست لديك الصلاحيات اللازمة لهذا الإجراء.', 'تعذّر الاتصال بالخادم.'],
  ])('is said in %s', async (language, forbidden, offline) => {
    await i18n.changeLanguage(language);

    installFakeApi({ 'GET /x': () => json(403, { message: 'Requires one of roles: TEACHER' }) });
    await expect(fetchApi('/x', {}, false)).rejects.toThrow(forbidden);
    installFakeApi({ 'GET /x': () => networkDown() });
    await expect(fetchApi('/x', {}, false)).rejects.toThrow(offline);
  });
});
