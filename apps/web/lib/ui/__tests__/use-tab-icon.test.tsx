import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useTabIcon } from '../use-tab-icon';

const KLASSO = '<link rel="icon" href="/icon.svg?v=1" type="image/svg+xml" sizes="any">';
const SCHOOL_ICON = 'https://files.example/school.png';

function Page({ icon }: { icon: string | null }) {
  useTabIcon(icon);
  return null;
}

const icons = () =>
  [...document.head.querySelectorAll('link[rel="icon"]')].map((link) => link.outerHTML);

beforeEach(() => {
  document.head.innerHTML = KLASSO;
});

afterEach(() => {
  document.head.innerHTML = '';
});

describe('useTabIcon', () => {
  it('shows the icon of the school, of whatever kind it is', () => {
    render(<Page icon={SCHOOL_ICON} />);

    expect(icons()).toEqual([`<link rel="icon" href="${SCHOOL_ICON}">`]);
  });

  it('keeps it when Next puts its own icon in the page afterwards', async () => {
    render(<Page icon={SCHOOL_ICON} />);

    document.head.innerHTML = KLASSO;

    await waitFor(() => expect(icons()).toEqual([`<link rel="icon" href="${SCHOOL_ICON}">`]));
  });

  it('puts the icon of Klasso back once the school has none any more', () => {
    const { rerender } = render(<Page icon={SCHOOL_ICON} />);

    rerender(<Page icon={null} />);

    expect(icons()).toEqual([KLASSO]);
  });

  it('goes from one icon of the school to the next', () => {
    const { rerender } = render(<Page icon={SCHOOL_ICON} />);

    rerender(<Page icon="https://files.example/other.png" />);
    expect(icons()).toEqual(['<link rel="icon" href="https://files.example/other.png">']);

    rerender(<Page icon={null} />);
    expect(icons()).toEqual([KLASSO]);
  });

  it('leaves the icon alone for a school without one', () => {
    render(<Page icon={null} />);

    expect(icons()).toEqual([KLASSO]);
  });
});
