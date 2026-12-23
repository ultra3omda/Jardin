import { ApiError } from '@/lib/api/client';
import { queryClient } from '@/lib/query-client';

/** How many times a query that always fails with this error is sent. */
async function attemptsFor(error: Error): Promise<number> {
  const queryFn = jest.fn(() => Promise.reject(error));
  await queryClient
    .fetchQuery({ queryKey: ['attempts', error.message], queryFn, retryDelay: 0 })
    .catch(() => undefined);
  return queryFn.mock.calls.length;
}

afterEach(() => queryClient.clear());

describe('a query that fails', () => {
  it.each([401, 403, 404, 429])('is not sent again after a %i answer', async (status) => {
    expect(await attemptsFor(new ApiError(status, `refused ${status}`))).toBe(1);
  });

  it.each([
    ['the network is down', 0],
    ['the API restarts', 503],
  ])('is sent twice more when %s', async (label, status) => {
    expect(await attemptsFor(new ApiError(status, label))).toBe(3);
  });
});
