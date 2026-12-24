import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { apiGet } from '@/lib/api/http';
import { useStudentDirectory } from '@/lib/api/student-directory';
import { useFilteredList } from '../use-filtered-list';
import { usePagedList } from '../use-paged-list';
import { useResource } from '../use-resource';

const LIST = '/api/things';
const DIRECTORY = '/api/students/directory';
const LINA = pupil('s1', 'Lina', 'Ben Ali');
const NO_FILTER = {};
type Things = { items: { id: string }[]; total: number };
const read = (token: string) => apiGet<Things>(LIST, token);

interface Reading {
  isError: boolean;
  refetch: () => void;
}

/** What each hook reads, and what is left of it on the screen. */
const READINGS: [name: string, use: () => Reading, seen: (reading: never) => unknown][] = [
  [
    'useResource',
    () => useResource(['things'], read),
    ({ data }: { data?: Things }) => data?.total,
  ],
  ['usePagedList', () => usePagedList(['things'], read), ({ total }: { total: number }) => total],
  [
    'useFilteredList',
    () => useFilteredList(['things'], NO_FILTER, read),
    ({ data }: { data?: Things }) => data?.total,
  ],
  [
    'useStudentDirectory',
    () => useStudentDirectory(),
    ({ data }: { data?: unknown[] }) => data?.length,
  ],
];

/** An API that answers the first time, then breaks down. */
function breaksDownAfter(goodAnswers: number) {
  let count = 0;
  const answer = () => {
    count += 1;
    return count <= goodAnswers ? { items: [LINA], total: 1 } : refuse(503);
  };
  fakeSchoolApi({ [LIST]: answer, [DIRECTORY]: answer });
  return () => count;
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe.each(READINGS)('%s', (_name, use, seen) => {
  it('keeps what it shows when it cannot be read again: a window may be open over it', async () => {
    const answers = breaksDownAfter(1);
    const { result } = renderHook(use, { wrapper: browserTab() });
    await waitFor(() => expect(seen(result.current as never)).toBe(1));

    act(() => result.current.refetch());
    await waitFor(() => expect(answers()).toBe(2));
    // Leaves the refusal the time to reach the screen.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(seen(result.current as never)).toBe(1);
    expect(result.current.isError).toBe(false);
  });

  it('says that it failed when there is nothing to show', async () => {
    breaksDownAfter(0);
    const { result } = renderHook(use, { wrapper: browserTab() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
