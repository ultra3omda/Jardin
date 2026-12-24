jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { Text } from 'react-native';

import { queryClient } from '@/lib/query-client';
import { installFakeApi, json } from '@/lib/test-utils/fake-api';
import { WithQueries } from '@/lib/test-utils/queries';
import { render } from '@/lib/test-utils/render';
import { useEmployees } from '../use-employees';

function Names() {
  const { active, isError } = useEmployees();
  return (
    <>
      <Text>{active.map(({ firstName }) => firstName).join(', ')}</Text>
      <Text>{isError ? 'not loaded' : 'fine'}</Text>
    </>
  );
}

const person = (firstName: string) => ({
  id: firstName,
  firstName,
  lastName: 'Gharbi',
  email: `${firstName}@ecole.test`,
  deletedAt: null,
});

afterEach(() => queryClient.clear());

it('keeps the employees on the screen when they cannot be read again', async () => {
  let isDown = false;
  const accounts = (firstName: string) => () =>
    isDown ? json(403, {}) : json(200, { items: [person(firstName)] });
  installFakeApi({
    'GET /api/users/teachers': accounts('Rim'),
    'GET /api/users/staff': accounts('Amine'),
  });
  const screen = await render(
    <WithQueries>
      <Names />
    </WithQueries>,
  );
  expect(screen.texts()).toEqual(['Amine, Rim', 'fine']);

  isDown = true;
  await screen.run(() => queryClient.invalidateQueries());

  expect(screen.texts()).toEqual(['Amine, Rim', 'fine']);
});
