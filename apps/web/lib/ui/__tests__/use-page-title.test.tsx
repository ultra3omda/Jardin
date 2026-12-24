import { render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { usePageTitle } from '../use-page-title';

function Page({ title }: { title?: string }) {
  usePageTitle(title);
  return null;
}

afterEach(() => {
  document.head.innerHTML = '';
});

describe('usePageTitle', () => {
  it('names the tab, and follows the page', () => {
    const { rerender } = render(<Page title="Élèves — Klasso" />);
    expect(document.title).toBe('Élèves — Klasso');

    rerender(<Page title="Classes — Klasso" />);
    expect(document.title).toBe('Classes — Klasso');
  });

  it('keeps the name when Next puts its own title in the page afterwards', async () => {
    render(<Page title="Élèves — Klasso" />);

    document.head.innerHTML = '<title>Klasso — La plateforme de votre école</title>';

    await waitFor(() => expect(document.title).toBe('Élèves — Klasso'));
  });

  it('leaves the title alone for a page without a name', () => {
    document.title = 'Klasso';
    render(<Page />);
    expect(document.title).toBe('Klasso');
  });
});
