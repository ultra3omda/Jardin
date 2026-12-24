import { QueryClientProvider, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { queryClient } from '@/lib/api/query-client';
import { inLocale, LOCALES, latinWords, MESSAGES } from '@/lib/test-utils/in-locale';

import { OutOfDateNotice } from '../out-of-date-notice';

const NOW = new Date('2026-12-24T13:30:00Z');
/** By the clock of the school, an hour ahead. */
const READ_AT = '14:30';

/** What the server answers from now on. */
let answer: () => Promise<string>;
const outOfReach = () => Promise.reject(new TypeError('Failed to fetch'));

interface PageProps {
  name?: string;
  isBackground?: boolean;
}

function Page({ name = 'unpaid', isBackground }: PageProps) {
  const { data } = useQuery({
    queryKey: [name],
    queryFn: () => answer(),
    retry: false,
    meta: { isBackground },
  });
  return <p>{data ?? 'nothing yet'}</p>;
}

const openPage = (page = <Page />) =>
  render(
    <QueryClientProvider client={queryClient}>
      <OutOfDateNotice />
      {page}
    </QueryClientProvider>,
  );

/** As when the person comes back to the tab. The screen hears of it a moment later. */
const readAgain = () =>
  act(async () => {
    await queryClient.refetchQueries();
    await new Promise((heard) => setTimeout(heard, 0));
  });
const notice = () => screen.queryByText(/Certaines informations datent/);
const retry = () => screen.getByRole('button', { name: 'Réessayer' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  answer = () => Promise.resolve('3 familles');
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.useRealTimers();
});

describe('what is on the screen and could not be read again', () => {
  it('says since when, and leaves it on the screen', async () => {
    openPage();
    await screen.findByText('3 familles');
    expect(notice()).toBeNull();

    answer = outOfReach;
    await readAgain();

    expect(screen.getByRole('status')).toHaveTextContent(
      `La mise à jour a échoué. Certaines informations datent de ${READ_AT}.`,
    );
    expect(screen.getByText('3 familles')).toBeInTheDocument();
  });

  it('says the day too when it is not today', async () => {
    openPage();
    await screen.findByText('3 familles');

    vi.setSystemTime(new Date('2026-12-25T07:00:00Z'));
    answer = outOfReach;
    await readAgain();

    expect(notice()).toHaveTextContent(/datent du 24 déc\. 2026.*14:30/);
  });

  it('reads it again on demand, and goes away once it is up to date', async () => {
    openPage();
    await screen.findByText('3 familles');
    answer = outOfReach;
    await readAgain();

    await userEvent.click(retry());
    await waitFor(() => expect(retry()).toBeEnabled());
    expect(notice()).toBeInTheDocument();

    answer = () => Promise.resolve('2 familles');
    await userEvent.click(retry());

    expect(await screen.findByText('2 familles')).toBeInTheDocument();
    expect(notice()).toBeNull();
  });

  it('gives the hour of the oldest one', async () => {
    const { rerender } = openPage();
    await screen.findByText('3 familles');
    vi.setSystemTime(new Date('2026-12-24T14:10:00Z'));
    answer = () => Promise.resolve('12 factures');
    rerender(
      <QueryClientProvider client={queryClient}>
        <OutOfDateNotice />
        <Page />
        <Page name="invoices" />
      </QueryClientProvider>,
    );
    await screen.findByText('12 factures');

    answer = outOfReach;
    await readAgain();

    expect(notice()).toHaveTextContent(`datent de ${READ_AT}`);
  });
});

it('leaves what sticks to the top of a page below it', async () => {
  const heightLeft = () => document.documentElement.style.getPropertyValue('--notice-height');
  let isTold: () => void = () => undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(tell: () => void) {
        isTold = tell;
      }
      observe = () => isTold();
      disconnect = () => {};
    },
  );
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(0);
  const { unmount } = openPage();
  expect(heightLeft()).toBe('0px');

  // On a phone, it is three lines tall.
  height.mockReturnValue(76);
  isTold();
  expect(heightLeft()).toBe('76px');

  unmount();
  expect(heightLeft()).toBe('');
  vi.unstubAllGlobals();
  height.mockRestore();
});

describe('what the notice has nothing to say about', () => {
  it('a page that could not be read at all: it says so itself', async () => {
    answer = outOfReach;
    openPage();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(screen.getByText('nothing yet')).toBeInTheDocument();
    expect(notice()).toBeNull();
  });

  it('a count that is read in the background, such as the one of the bell', async () => {
    openPage(<Page isBackground />);
    await screen.findByText('3 familles');

    answer = outOfReach;
    await readAgain();

    expect(notice()).toBeNull();
  });

  it('older messages that did not come: those on the screen are of now', async () => {
    let older: { fetchNextPage: () => Promise<unknown> };
    function Messages() {
      const pages = useInfiniteQuery({
        queryKey: ['messages'],
        queryFn: () => answer(),
        initialPageParam: 1,
        getNextPageParam: () => 2,
        retry: false,
      });
      older = pages;
      return <p>{pages.data?.pages.join()}</p>;
    }
    openPage(<Messages />);
    await screen.findByText('3 familles');

    answer = outOfReach;
    await act(async () => {
      await older.fetchNextPage();
      await new Promise((heard) => setTimeout(heard, 0));
    });

    expect(notice()).toBeNull();
  });

  it('a page that was left', async () => {
    const { rerender } = openPage();
    await screen.findByText('3 familles');
    answer = outOfReach;
    await readAgain();
    expect(notice()).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={queryClient}>
        <OutOfDateNotice />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(notice()).toBeNull());
  });
});

it.each(LOCALES)('speaks %s', async (locale) => {
  render(
    inLocale(
      <QueryClientProvider client={queryClient}>
        <OutOfDateNotice />
        <Page />
      </QueryClientProvider>,
      locale,
    ),
  );
  await screen.findByText('3 familles');
  answer = outOfReach;
  await readAgain();

  const status = screen.getByRole('status');
  expect(status).toHaveTextContent(READ_AT);
  expect(screen.getByRole('button', { name: MESSAGES[locale].common.retry })).toBeInTheDocument();
  if (locale === 'ar') expect(latinWords(status)).toEqual([]);
});
