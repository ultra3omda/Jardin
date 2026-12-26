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

  it('shows a small picture that decorates, in place of an icon', () => {
    renderInLocale(<EmptyState illustration="aucun-message" title="Aucun message" />, 'fr');

    const picture = screen.getByRole('status', { name: 'Aucun message' }).querySelector('img');
    expect(picture).toHaveAttribute('src', '/illustrations/aucun-message.webp');
    expect(picture).toHaveAttribute('width', '120');
    expect(picture).toHaveAttribute('alt', '');
  });

  it('takes the size its place gives the picture', () => {
    renderInLocale(<EmptyState illustration="premiere-ecole" size={200} title="…" />, 'fr');

    expect(screen.getByRole('status').querySelector('img')).toHaveAttribute('height', '200');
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
});
