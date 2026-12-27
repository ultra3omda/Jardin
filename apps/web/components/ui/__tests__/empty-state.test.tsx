import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EmptyState } from '@/components/ui/empty-state';
import { renderInLocale } from '@/lib/test-utils/render-in-locale';

/** The real links of the site, which write the language in their address. */
vi.mock('@/i18n/routing', (original) => original());

afterEach(cleanup);

describe('An empty list', () => {
  it('leads to the next step in the language of the page', () => {
    renderInLocale(
      <EmptyState icon={null} title="…" action={{ label: 'تسجيل تلميذ', href: '/students/new' }} />,
      'ar',
    );

    expect(screen.getByRole('link', { name: 'تسجيل تلميذ' })).toHaveAttribute(
      'href',
      '/ar/students/new',
    );
  });

  it('shows the picture drawn for the page in place of the icon', () => {
    const { container } = renderInLocale(
      <EmptyState illustration="aucun-message" title="Aucun message" />,
      'fr',
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      '/illustrations/aucun-message-320.webp',
    );
    // The title already says it: the picture adds nothing for a screen reader.
    expect(screen.getByRole('status', { name: 'Aucun message' })).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('still takes an icon, and says its title, its sentence and its button', () => {
    const onClick = vi.fn();
    renderInLocale(
      <EmptyState
        icon={<svg data-testid="icon" />}
        title="Aucune facture"
        description="Les factures du mois apparaîtront ici."
        action={{ label: 'Créer une facture', onClick }}
      />,
      'fr',
    );

    expect(screen.getByTestId('icon').parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Aucune facture')).toBeVisible();
    expect(screen.getByText('Les factures du mois apparaîtront ici.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Créer une facture' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('offers a second, quieter way to fill it beside the first', () => {
    const onClear = vi.fn();
    renderInLocale(
      <EmptyState
        illustration="aucun-eleve"
        title="Aucun élève"
        action={{ label: 'Nouvel élève', href: '/students/new' }}
        secondaryAction={{ label: 'Importer un fichier', onClick: onClear }}
      />,
      'fr',
    );

    // One filled button: the other way in is an outline.
    expect(screen.getByRole('link', { name: 'Nouvel élève' })).toHaveClass('bg-primary');
    const other = screen.getByRole('button', { name: 'Importer un fichier' });
    expect(other).toHaveClass('border-control');
    expect(other).not.toHaveClass('bg-primary');
    fireEvent.click(other);
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
