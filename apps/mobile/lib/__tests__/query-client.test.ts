import { QueryObserver, onlineManager, type QueryKey } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/client';
import { queryClient, refetchStaleQueries } from '@/lib/query-client';
import { moveAppTo } from '@/lib/test-utils/app-state';

const MINUTE = 60_000;

/** How many times a query that always fails with this error is sent. */
async function attemptsFor(error: Error): Promise<number> {
  const queryFn = jest.fn(() => Promise.reject(error));
  await queryClient
    .fetchQuery({ queryKey: ['attempts', error.message], queryFn, retryDelay: 0 })
    .catch(() => undefined);
  return queryFn.mock.calls.length;
}

/** A screen that displays this data, with the default freshness unless told otherwise. */
async function display(queryKey: QueryKey, staleTime?: number): Promise<jest.Mock> {
  const queryFn = jest.fn(async () => 'data');
  const observer = new QueryObserver(queryClient, {
    queryKey,
    queryFn,
    ...(staleTime === undefined ? {} : { staleTime }),
  });
  observer.subscribe(() => undefined);
  await jest.advanceTimersByTimeAsync(0);
  expect(queryFn).toHaveBeenCalledTimes(1);
  return queryFn;
}

beforeEach(() => {
  jest.useFakeTimers();
  queryClient.mount();
});

afterEach(() => {
  queryClient.unmount();
  queryClient.clear();
  onlineManager.setOnline(true);
  jest.useRealTimers();
});

describe('a query that fails', () => {
  beforeEach(() => jest.useRealTimers());

  it.each([401, 403, 404, 429])('is not sent again after a %i answer', async (status) => {
    expect(await attemptsFor(new ApiError(status, `refused ${status}`))).toBe(1);
  });

  it.each([
    ['the network is down', 0],
    ['the API restarts', 503],
  ])('is sent twice more when %s', async (label, status) => {
    expect(await attemptsFor(new ApiError(status, label))).toBe(3);
  });

  it('is really sent when the device says it is offline, so that the screen shows a failure', async () => {
    onlineManager.setOnline(false);

    expect(await attemptsFor(new ApiError(404, 'offline'))).toBe(1);
  });
});

describe('coming back to the app after a while', () => {
  it('reloads what is out of date, and only that', async () => {
    const homework = await display(['homework'], MINUTE);
    const calendar = await display(['calendar'], 60 * MINUTE);

    await moveAppTo('background');
    await jest.advanceTimersByTimeAsync(10 * MINUTE);
    expect(homework).toHaveBeenCalledTimes(1);
    await moveAppTo('active');
    await jest.advanceTimersByTimeAsync(0);

    expect(homework).toHaveBeenCalledTimes(2);
    expect(calendar).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the roll call', ['attendance', 'class-1', '2026-03-12']],
    ['the pupils of a roll call or a grade sheet', ['attendance-roster', 'class-1']],
    ['the grades of an evaluation', ['evaluations', 'detail', 'evaluation-1']],
    ['the pupils of a bus route', ['transport-assignments', 'route-1']],
    ['the colours of the school', ['branding']],
  ])('does not reload %s, whose form would lose what was typed', async (_, queryKey) => {
    const formData = await display(queryKey, 0);

    await moveAppTo('background');
    await moveAppTo('active');
    await refetchStaleQueries();
    await jest.advanceTimersByTimeAsync(0);

    expect(formData).toHaveBeenCalledTimes(1);
  });
});

describe('displaying another tab', () => {
  it('reloads what is out of date, and only that', async () => {
    const homework = await display(['homework'], MINUTE);
    const calendar = await display(['calendar'], 60 * MINUTE);
    await jest.advanceTimersByTimeAsync(10 * MINUTE);

    await refetchStaleQueries();

    expect(homework).toHaveBeenCalledTimes(2);
    expect(calendar).toHaveBeenCalledTimes(1);
  });
});

it('considers the dashboard out of date once something has been saved', async () => {
  const dashboard = await display(['dashboard', 'overview'], 60 * MINUTE);

  await queryClient
    .getMutationCache()
    .build(queryClient, { mutationFn: async () => 'saved' })
    .execute(undefined);
  expect(dashboard).toHaveBeenCalledTimes(1);
  await refetchStaleQueries();

  expect(dashboard).toHaveBeenCalledTimes(2);
});
