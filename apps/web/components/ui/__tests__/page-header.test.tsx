import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { PageHeader } from '../page-header';
import { PagePartProvider } from '../page-part';

describe('PageHeader', () => {
  it('renders the title as the single h1', () => {
    render(<PageHeader title="Élèves" />);
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Élèves');
  });

  it('renders the description when provided', () => {
    render(<PageHeader title="Élèves" description="Gérez vos élèves" />);
    expect(screen.getByText('Gérez vos élèves')).toBeInTheDocument();
  });

  it('omits the description paragraph when absent', () => {
    const { container } = render(<PageHeader title="Élèves" />);
    expect(container.querySelector('p')).toBeNull();
  });

  it('renders actions', () => {
    render(<PageHeader title="Élèves" actions={<button type="button">Ajouter</button>} />);
    expect(screen.getByRole('button', { name: 'Ajouter' })).toBeInTheDocument();
  });

  it('leaves the actions beside a long description', () => {
    render(<PageHeader title="Périodes" description="Les trimestres de chaque année…" />);

    // As wide as its text on one line, it pushed the button under the title.
    expect(screen.getByRole('heading').parentElement).toHaveClass('flex-1', 'basis-60');
  });

  it('leaves the actions beside a title alone, however narrow the phone', () => {
    render(<PageHeader title="Élèves" />);

    expect(screen.getByRole('heading').parentElement).not.toHaveClass('basis-60');
  });

  it('writes the title in the font of the page titles, smaller on a phone', () => {
    render(<PageHeader title="Élèves" description="Gérez vos élèves" />);

    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveClass('font-display', 'font-semibold', 'text-foreground');
    expect(title).toHaveClass('text-2xl', 'leading-8', 'sm:text-3xl', 'sm:leading-[2.375rem]');
    expect(screen.getByText('Gérez vos élèves')).toHaveClass('text-base', 'text-muted-foreground');
  });

  it('steps down under the title of the page: a tab has a title of its own', () => {
    render(
      <>
        <PageHeader title="Santé" />
        <PagePartProvider value>
          <PageHeader title="Vaccinations" />
        </PagePartProvider>
      </>,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Santé');
    const part = screen.getByRole('heading', { level: 2 });
    expect(part).toHaveTextContent('Vaccinations');
    // One title in Fraunces on a page.
    expect(part).not.toHaveClass('font-display');
  });
});
