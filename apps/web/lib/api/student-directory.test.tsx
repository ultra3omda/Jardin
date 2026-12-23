import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  browserTab,
  fakeSchoolApi,
  pupil,
  refuse,
  signIn,
  signOut,
} from './__tests__/fake-school-api';
import { searchStudents, useStudentDirectory, useStudentNames } from './student-directory';

const LINA = pupil('s1', 'Lina', 'Ben Ali', 'c1');
const ELYES = pupil('s2', 'Élyes', 'Zouari', 'c2');

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(() => {
  signOut();
  vi.unstubAllGlobals();
});

function directoryOf(...items: unknown[]) {
  return { '/api/students/directory': () => ({ items, total: items.length }) };
}

describe('useStudentDirectory', () => {
  it('gives every pupil from one request without paging', async () => {
    const requested = fakeSchoolApi(directoryOf(LINA, ELYES));

    const { result } = renderHook(() => useStudentDirectory(), { wrapper: browserTab() });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual([LINA, ELYES]));
    expect(result.current.isLoading).toBe(false);
    expect(requested).toEqual(['/api/students/directory']);
  });

  it('is downloaded once for all the screens of a tab, whatever the class they show', async () => {
    const requested = fakeSchoolApi(directoryOf(LINA, ELYES));
    const wrapper = browserTab();

    const first = renderHook(() => useStudentDirectory(), { wrapper });
    await waitFor(() => expect(first.result.current.data).toHaveLength(2));
    const second = renderHook(() => useStudentDirectory({ classId: 'c2' }), { wrapper });

    expect(second.result.current.data).toEqual([ELYES]);
    expect(requested).toHaveLength(1);
  });

  it('waits for the session', async () => {
    const requested = fakeSchoolApi(directoryOf(LINA));
    signOut();
    const { result } = renderHook(() => useStudentDirectory(), { wrapper: browserTab() });
    expect(requested).toEqual([]);

    act(() => signIn('SCHOOL_ADMIN'));

    await waitFor(() => expect(result.current.data).toEqual([LINA]));
  });

  it('gives nothing to a screen that is not ready for it, even once another one loaded it', async () => {
    fakeSchoolApi(directoryOf(LINA, ELYES));
    const wrapper = browserTab();
    const loaded = renderHook(() => useStudentDirectory(), { wrapper });
    await waitFor(() => expect(loaded.result.current.data).toHaveLength(2));

    const { result } = renderHook(() => useStudentDirectory({ classId: '', enabled: false }), {
      wrapper,
    });

    expect(result.current).toMatchObject({ data: undefined, isLoading: false, isError: false });
  });

  it('never shows the pupils of the previous account to the next one', async () => {
    fakeSchoolApi(directoryOf(LINA, ELYES));
    const wrapper = browserTab();
    const { result } = renderHook(() => useStudentDirectory(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));

    fakeSchoolApi(directoryOf(LINA));
    act(() => signIn('PARENT'));

    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data).toEqual([LINA]));
  });

  it('reports a failure and recovers when asked again', async () => {
    fakeSchoolApi({ '/api/students/directory': () => refuse(503) });
    const { result } = renderHook(() => useStudentDirectory(), { wrapper: browserTab() });
    await waitFor(() => expect(result.current.isError).toBe(true));

    fakeSchoolApi(directoryOf(LINA));
    act(() => result.current.refetch());

    await waitFor(() => expect(result.current.data).toEqual([LINA]));
    expect(result.current.isError).toBe(false);
  });
});

describe('useStudentNames', () => {
  it('names a pupil, and says so when they have left the school', async () => {
    fakeSchoolApi(directoryOf(LINA));
    const { result } = renderHook(() => useStudentNames(), { wrapper: browserTab() });

    expect(result.current('s1')).toBe('…');
    await waitFor(() => expect(result.current('s1')).toBe('Lina Ben Ali'));
    expect(result.current('gone')).toBe('Ancien élève');
  });

  it('does not take a failed download for a pupil who left', async () => {
    fakeSchoolApi({ '/api/students/directory': () => refuse(503) });
    const { result } = renderHook(() => useStudentNames(), { wrapper: browserTab() });

    await waitFor(() => expect(result.current('s1')).toBe('Nom indisponible'));
  });
});

describe('searchStudents', () => {
  it.each([
    ['any case', 'LINA'],
    ['missing accents', 'elyes'],
    ['last name first', 'zouari élyes'],
    ['the beginning of each word', 'él zou'],
  ])('finds a pupil with %s', (_, typed) => {
    expect(searchStudents([LINA, ELYES], typed)).toHaveLength(1);
  });

  it('keeps only the pupils matching every word', () => {
    expect(searchStudents([LINA, ELYES], 'lina zouari')).toEqual([]);
  });
});
