import { Platform, Text } from 'react-native';
import { PageDirection } from '@/components/ui/page-direction';
import { setAppLanguage } from '@/lib/i18n';
import { render } from '@/lib/test-utils/render';

jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

const openPage = () =>
  render(
    <PageDirection>
      <Text>Bonjour</Text>
    </PageDirection>,
  );

const directions = (screen: Awaited<ReturnType<typeof openPage>>) =>
  screen.root.findAll((node) => typeof node.props.dir === 'string').map((node) => node.props.dir);

afterEach(async () => {
  jest.restoreAllMocks();
  await setAppLanguage('fr');
});

it('turns the page of a browser over as soon as Arabic is chosen', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  const screen = await openPage();
  expect(new Set(directions(screen))).toEqual(new Set(['ltr']));

  await screen.run(async () => {
    await setAppLanguage('ar');
  });

  expect(new Set(directions(screen))).toEqual(new Set(['rtl']));
  expect(screen.shows('Bonjour')).toBe(true);
});

it('leaves it to the system on a phone', async () => {
  const screen = await openPage();

  expect(directions(screen)).toEqual([]);
  expect(screen.shows('Bonjour')).toBe(true);
});
