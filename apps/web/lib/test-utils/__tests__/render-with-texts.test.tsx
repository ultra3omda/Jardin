import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { latinWords, renderInLocale } from '../render-in-locale';

function SaveButton() {
  return <button type="button">{useTranslations('common')('save')}</button>;
}

afterEach(cleanup);

describe('a component in a test', () => {
  it('has the French texts, as in the pages, without asking for them', () => {
    const { rerender } = render(<SaveButton />);
    expect(screen.getByRole('button')).toHaveTextContent('Enregistrer');

    rerender(
      <p>
        <SaveButton />
      </p>,
    );
    expect(screen.getByRole('button')).toHaveTextContent('Enregistrer');
  });

  it('keeps them inside what the test puts around it', () => {
    render(<SaveButton />, {
      wrapper: ({ children }: { children: ReactNode }) => <main>{children}</main>,
    });
    expect(screen.getByRole('main')).toHaveTextContent('Enregistrer');

    const { result } = renderHook(() => useTranslations('common')('cancel'));
    expect(result.current).toBe('Annuler');
  });

  it('can be shown in another language', () => {
    const { container } = renderInLocale(<SaveButton />, 'ar');
    expect(screen.getByRole('button')).toHaveTextContent('حفظ');
    expect(latinWords(container)).toEqual([]);
  });
});
