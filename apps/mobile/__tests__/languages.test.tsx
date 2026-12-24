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
import i18n from '@/lib/i18n';
import { getTabsForRole } from '@/lib/tabs';
import { installFakeApi, json, networkDown } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { PARENT, sessionOf } from '@/lib/test-utils/sessions';

afterEach(async () => {
  await endSession(null);
  await i18n.changeLanguage('fr');
});

/** The bar of a parent, on the first tab. */
function ParentTabs() {
  const routes = getTabsForRole('PARENT').map(({ name }) => ({ key: name, name }));
  const navigation = { emit: () => ({ defaultPrevented: false }), navigate: jest.fn() };
  const props = { state: { index: 0, routes }, navigation } as unknown as BottomTabBarProps;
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
    expect(screen.allByRole('button').map((tab) => tab.props.accessibilityLabel)).toEqual(names);
  });
});

describe('the profile', () => {
  it('changes language at once', async () => {
    await openSession(sessionOf(PARENT, 'profile'));
    const screen = await render(<ProfileScreen />);
    expect(screen.shows('Informations du compte')).toBe(true);

    await screen.press('English', 'radio');

    expect(screen.shows('Account details')).toBe(true);
    expect(screen.shows('Informations du compte')).toBe(false);
    await screen.press('Sign out');
    expect(screen.shows('Do you really want to sign out?')).toBe(true);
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
