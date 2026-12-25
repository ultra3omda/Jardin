import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  browserTab,
  closeSchool,
  fakeSchoolApi,
  signIn,
} from '@/lib/api/__tests__/fake-school-api';
import { useStudentCommands } from '@/lib/nav/use-student-commands';

const LINA = { id: 's1', firstName: 'Lina', lastName: 'Ben Ali' };

function searching(query: string) {
  signIn('SCHOOL_ADMIN');
  const requested = fakeSchoolApi({ '/api/students': () => ({ items: [LINA], total: 1 }) });
  const hook = renderHook((text: string) => useStudentCommands(text), {
    wrapper: browserTab(),
    initialProps: query,
  });
  return { ...hook, requested };
}

afterEach(closeSchool);

describe('useStudentCommands', () => {
  it('waits for a second letter', () => {
    const { result, requested } = searching('l');
    expect(result.current).toMatchObject({ results: [], loading: false });
    expect(requested).toEqual([]);
  });

  it('asks the server once the person stops typing, and not at each letter', async () => {
    const { result, rerender, requested } = searching('li');
    expect(result.current.loading).toBe(true);
    rerender('lin');
    rerender('lina');

    await waitFor(() => expect(result.current.results).toHaveLength(1));

    expect(requested).toHaveLength(1);
    expect(requested[0]).toContain('search=lina');
    expect(result.current.results[0]).toMatchObject({
      kind: 'goto',
      label: 'Lina Ben Ali',
      href: '/students/s1',
      group: 'Élèves',
    });
  });

  it('shows nothing of the previous search while the next one is being typed', async () => {
    const { result, rerender } = searching('lina');
    await waitFor(() => expect(result.current.results).toHaveLength(1));

    rerender('youssef');

    expect(result.current).toMatchObject({ results: [], loading: true });
  });
});
