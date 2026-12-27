import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { DetailPage, DetailSection } from '../detail-page';

vi.mock('@/i18n/routing', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('DetailPage', () => {
  const tabs = [
    { id: 'overview', label: 'Infos' },
    { id: 'grades', label: 'Notes' },
  ];
  const panels = { overview: <p>Bloc infos</p>, grades: <p>Bloc notes</p> };

  it('rend le titre, le lien retour et le 1er panneau par défaut', () => {
    render(
      <DetailPage
        backHref="/dashboard"
        backLabel="Retour"
        title="Lina Ben Ali"
        subtitle="CM2"
        tabs={tabs}
        panels={panels}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lina Ben Ali');
    expect(screen.getByRole('link', { name: /Retour/ })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByText('Bloc infos')).toBeInTheDocument();
    expect(screen.queryByText('Bloc notes')).toBeNull();
  });

  it('change de panneau au clic sur un onglet', () => {
    render(<DetailPage backHref="/x" backLabel="Retour" title="T" tabs={tabs} panels={panels} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }));
    expect(screen.getByText('Bloc notes')).toBeInTheDocument();
  });

  it('pose des sections sur la page quand il n’y a pas d’onglets', () => {
    render(
      <DetailPage
        backHref="/students"
        backLabel="Élèves"
        title="Lina Ben Ali"
        portrait={<span data-testid="portrait" />}
        status={<span>Ancien élève</span>}
        actions={<button>Modifier</button>}
      >
        <DetailSection title="Identité" action={<button>Lier un parent</button>}>
          <p>Née le 8 mars 2019</p>
        </DetailSection>
      </DetailPage>,
    );

    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lina Ben Ali');
    expect(screen.getByTestId('portrait')).toBeInTheDocument();
    expect(screen.getByText('Ancien élève')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Modifier' })).toBeInTheDocument();
    // A section is a part of the page that a screen reader can go to by its title.
    const section = screen.getByRole('region', { name: 'Identité' });
    expect(section).toHaveTextContent('Née le 8 mars 2019');
    expect(screen.getByRole('heading', { level: 2, name: 'Identité' })).toBeInTheDocument();
    expect(section.className).not.toMatch(/bg-card|border\b/);
  });

  it('écrit les initiales sur la teinte pâle de la couleur d’action', () => {
    render(
      <DetailPage
        backHref="/x"
        backLabel="Retour"
        title="Lina Ben Ali"
        avatar={{ initials: 'LB' }}
      />,
    );

    expect(screen.getByText('LB')).toHaveClass('bg-primary/10', 'text-primary');
  });
});
