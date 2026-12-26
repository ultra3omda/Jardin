import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { BulkActionBar } from '../bulk-action-bar';

describe('BulkActionBar', () => {
  it('reste sous la bande « informations anciennes », qui colle aussi en haut de la page', () => {
    render(
      <BulkActionBar count={1} onClear={() => {}}>
        {null}
      </BulkActionBar>,
    );
    expect(screen.getByRole('status')).toHaveClass('top-[calc(var(--notice-height,0px)+0.5rem)]');
  });
  it('se tient en bas de l’écran quand elle est écrite après sa liste', () => {
    render(
      <BulkActionBar count={1} placement="bottom" onClear={() => {}}>
        {null}
      </BulkActionBar>,
    );
    expect(screen.getByRole('status')).toHaveClass(
      'sticky',
      'bottom-4',
      'bg-night',
      'text-on-night',
    );
  });
  it('ne rend rien quand count = 0', () => {
    const { container } = render(
      <BulkActionBar count={0} onClear={() => {}}>
        <button>X</button>
      </BulkActionBar>,
    );
    expect(container).toBeEmptyDOMElement();
  });
  it('affiche le compte, les actions et déclenche onClear', () => {
    const onClear = vi.fn();
    render(
      <BulkActionBar count={3} onClear={onClear}>
        <button>Exporter</button>
      </BulkActionBar>,
    );
    expect(screen.getByText(/3 sélectionnés/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exporter' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Désélectionner/ }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
