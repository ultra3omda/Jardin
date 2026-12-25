import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { useSchoolTexts } from '../use-school-texts';

const inSchoolOf = (type: string) => useAuthStore.setState({ tenant: { type } as never });

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
});

describe('the words of a school', () => {
  it('are those of a kindergarten in a kindergarten, and of a school anywhere else', () => {
    const { result, rerender } = renderHook(() => useSchoolTexts('fields'));
    const placeholder = () => result.current('searchStudent');

    expect(placeholder()).toBe('Rechercher un élève');
    inSchoolOf('KINDERGARTEN');
    rerender();
    expect(placeholder()).toBe('Rechercher un enfant');
    inSchoolOf('MIXED');
    rerender();
    expect(placeholder()).toBe('Rechercher un élève');
  });

  it('come with the other values of the text, and with the texts that have only one version', () => {
    inSchoolOf('KINDERGARTEN');
    const { result } = renderHook(() => useSchoolTexts('fields'));

    expect(result.current('noStudentNamed', { text: 'Lina' })).toBe('Aucun enfant pour « Lina ».');
    expect(result.current.rich('noStudentNamed', { text: 'Lina' })).toBe(
      'Aucun enfant pour « Lina ».',
    );
    expect(result.current('media.photo', { number: 2 })).toBe('Photo 2');
  });

  it('stay the same object while nothing changes, so that an effect may use them', () => {
    const { result, rerender } = renderHook(() => useSchoolTexts('fields'));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
