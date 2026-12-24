/** Above the tabs: since when some of what the app shows could not be read again. */
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Text } from 'react-native';

import { OutOfDateNotice } from '@/components/ui/out-of-date-notice';
import { ApiError } from '@/lib/api/client';
import { setAppLanguage } from '@/lib/i18n';
import { queryClient } from '@/lib/query-client';
import { latinWordsOn } from '@/lib/test-utils/latin-words';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, useFakeClock } from '@/lib/test-utils/render';

jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

const NOW = Date.parse('2026-12-24T13:30:00Z');
const TODAY = 'La mise à jour a échoué. Certaines informations datent de 14:30.';

const noNetwork = new ApiError(0, 'out of reach');
/** What the server answers from now on. */
let answer: () => Promise<string>;
const failWith = (error: Error) => {
  answer = () => Promise.reject(error);
};

function Page({ isBackground }: { isBackground?: boolean }) {
  const { data } = useQuery({
    queryKey: ['unpaid'],
    queryFn: () => answer(),
    retry: false,
    meta: { isBackground },
  });
  return <Text>{data ?? 'nothing yet'}</Text>;
}

const openPage = (page = <Page />) =>
  render(
    <WithQueries>
      <>
        {page}
        <OutOfDateNotice />
      </>
    </WithQueries>,
  );

/** As when the person comes back to the app, or pulls the page down. */
const readAgain = () => queryClient.refetchQueries();

beforeEach(() => {
  useFakeClock(NOW);
  answer = () => Promise.resolve('3 familles');
});

afterEach(async () => {
  queryClient.clear();
  await setAppLanguage('fr');
  jest.useRealTimers();
});

it('says since when, and leaves on the screen what was read then', async () => {
  const screen = await openPage();
  expect(screen.texts()).toEqual(['3 familles']);

  failWith(noNetwork);
  await screen.run(readAgain);

  expect(screen.texts()).toEqual(['3 familles', TODAY, 'Réessayer']);
});

it('says the day too when it is not today', async () => {
  const screen = await openPage();

  jest.setSystemTime(Date.parse('2026-12-25T07:00:00Z'));
  failWith(noNetwork);
  await screen.run(readAgain);

  expect(screen.shows('datent du jeudi 24 décembre 2026 à 14:30')).toBe(true);
});

it('reads it again on demand, and goes away once it is up to date', async () => {
  const screen = await openPage();
  failWith(noNetwork);
  await screen.run(readAgain);

  await screen.press('Réessayer');
  expect(screen.shows(TODAY)).toBe(true);

  answer = () => Promise.resolve('2 familles');
  await screen.press('Réessayer');

  expect(screen.texts()).toEqual(['2 familles']);
});

it('speaks of the quota the whole school shares, which holds back every page', async () => {
  const screen = await openPage();

  failWith(new ApiError(429, 'too many'));
  await screen.run(readAgain);

  expect(screen.shows(TODAY)).toBe(true);
});

describe('has nothing to say', () => {
  it('about a page that could not be read at all: it says so itself', async () => {
    failWith(noNetwork);
    const screen = await openPage();

    expect(screen.texts()).toEqual(['nothing yet']);
  });

  it('about a count that is read in the background, such as the one of the tabs', async () => {
    const screen = await openPage(<Page isBackground />);

    failWith(noNetwork);
    await screen.run(readAgain);

    expect(screen.texts()).toEqual(['3 familles']);
  });

  it('about older pages that did not come: what is on the screen is of now', async () => {
    let older: ReturnType<typeof usePages>;
    const usePages = () =>
      useInfiniteQuery({
        queryKey: ['messages'],
        queryFn: () => answer(),
        initialPageParam: 1,
        getNextPageParam: () => 2,
        retry: false,
      });
    function Messages() {
      older = usePages();
      return <Text>{older.data?.pages.join()}</Text>;
    }
    const screen = await openPage(<Messages />);

    failWith(noNetwork);
    await screen.run(async () => void (await older.fetchNextPage()));

    expect(screen.texts()).toEqual(['3 familles']);
  });

  it('about a refusal, which may come from a page left in another tab', async () => {
    const screen = await openPage();

    failWith(new ApiError(404, 'gone'));
    await screen.run(readAgain);

    expect(screen.texts()).toEqual(['3 familles']);
  });
});

it('speaks Arabic', async () => {
  await setAppLanguage('ar');
  const screen = await openPage(<></>);
  await screen.run(async () => {
    await queryClient.prefetchQuery({ queryKey: ['unpaid'], queryFn: () => answer() });
  });
  await screen.update(
    <WithQueries>
      <>
        <Page />
        <OutOfDateNotice />
      </>
    </WithQueries>,
  );

  failWith(noNetwork);
  await screen.run(readAgain);

  expect(screen.shows('14:30')).toBe(true);
  expect(latinWordsOn(screen)).toEqual(['familles']);
});
