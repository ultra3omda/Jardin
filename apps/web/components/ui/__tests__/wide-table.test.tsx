/**
 * A table wider than the screen: a finger scrolls it, the keyboard has to reach it first.
 */
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

import { WideTable } from '../wide-table';

/** A box 300 wide, and what it holds. The browser says when either changes. */
function browserWith(width: { content: number }) {
  let tell = () => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(measure: () => void) {
        tell = measure;
      }
      observe = () => tell();
      disconnect = () => {};
    },
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => width.content);
  return { changed: () => act(() => tell()) };
}

const table = (
  <WideTable label="Emploi du temps">
    <tbody>
      <tr>
        <td>Calcul</td>
      </tr>
    </tbody>
  </WideTable>
);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('A table wider than the screen', () => {
  it('is reached with the keyboard, and says its name', () => {
    browserWith({ content: 640 });
    render(table);

    const box = screen.getByRole('group', { name: 'Emploi du temps' });
    expect(box).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('table', { name: 'Emploi du temps' })).toBeInTheDocument();
  });

  it('is not one more stop when all of it is seen', () => {
    browserWith({ content: 300 });
    render(table);

    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.getByRole('table').parentElement).not.toHaveAttribute('tabindex');
  });

  it('follows the window that gets narrower, and the rows that arrive', () => {
    const width = { content: 300 };
    const browser = browserWith(width);
    render(table);

    width.content = 640;
    browser.changed();
    expect(screen.getByRole('group')).toBeInTheDocument();

    width.content = 300;
    browser.changed();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('shows its table where the browser cannot tell', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    render(table);

    expect(screen.getByRole('table')).toBeInTheDocument();
  });
});

/** Their own lots give them the shared table. */
const NOT_MOVED_YET = /\/(billing|caisse|depenses|fournisseurs|frais|payments)\/|components\/hr\//;

describe('Every table that scrolls sideways', () => {
  it('is the shared one', () => {
    const byHand = clientSources
      .filter(({ code }) => /overflow-(x-)?auto[^>]*>\s*<table/.test(code))
      .map(({ path }) => path)
      .filter((path) => !NOT_MOVED_YET.test(path) && path !== 'components/ui/wide-table.tsx');

    expect(byHand).toEqual([]);
  });
});
