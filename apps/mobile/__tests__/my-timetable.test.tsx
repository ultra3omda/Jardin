jest.mock('expo-secure-store', () => require('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-router', () => require('@/lib/test-utils/expo-router-mock'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import '@/lib/i18n';
import TeacherScheduleScreen from '@/app/(app)/classes/schedule';
import { CLASSES_KEYS } from '@/lib/api/classes';
import { queryClient } from '@/lib/query-client';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';

const LESSON = {
  id: 'l1',
  dayOfWeek: 1,
  periodStart: '08:00',
  periodEnd: '09:00',
  subject: 'Calcul',
  room: null,
  classId: 'c1',
  className: 'CP-A',
};
const FAILED = "Impossible de charger l'emploi du temps.";

afterEach(() => queryClient.clear());

it('stays on the screen when the network fails as it is read again', async () => {
  let isDown = false;
  installFakeApi({
    'GET /api/classes/my-schedule': () =>
      isDown ? json(429, {}) : json(200, { items: [LESSON], total: 1 }),
  });
  const screen = await render(
    <WithQueries>
      <TeacherScheduleScreen />
    </WithQueries>,
  );
  expect(screen.shows('Calcul')).toBe(true);

  isDown = true;
  await screen.run(() => queryClient.invalidateQueries({ queryKey: CLASSES_KEYS.all }));

  expect(screen.shows('Calcul')).toBe(true);
  expect(screen.shows(FAILED)).toBe(false);
});

it('can be asked for again when it could not be read at all', async () => {
  installFakeApi({ 'GET /api/classes/my-schedule': () => json(429, {}) });
  const screen = await render(
    <WithQueries>
      <TeacherScheduleScreen />
    </WithQueries>,
  );

  expect(screen.shows(FAILED)).toBe(true);
  expect(screen.byRole('button', 'Réessayer')).toBeTruthy();
});
