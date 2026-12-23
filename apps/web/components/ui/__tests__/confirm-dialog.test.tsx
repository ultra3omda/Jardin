import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';

import { ConfirmDialog } from '../confirm-dialog';

function setup(props: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmDialog
      open
      title="Supprimer cet élève ?"
      description="Cette action est irréversible."
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...props}
    />,
  );
  return { onConfirm, onCancel };
}

describe('ConfirmDialog', () => {
  it('renders title + description as an accessible dialog when open', () => {
    setup();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Supprimer cet élève ?')).toBeInTheDocument();
    expect(screen.getByText('Cette action est irréversible.')).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    render(<ConfirmDialog open={false} title="X" onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('fires onConfirm and onCancel', () => {
    const { onConfirm, onCancel } = setup({ confirmLabel: 'Supprimer', cancelLabel: 'Annuler' });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('disables the action and shows a pending label while loading', () => {
    setup({ loading: true, confirmLabel: 'Supprimer' });
    expect(screen.getByRole('button', { name: 'Veuillez patienter…' })).toBeDisabled();
  });

  it('reads the consequence out when it opens', () => {
    setup();
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      'Cette action est irréversible.',
    );
  });

  it('starts on the harmless answer', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Annuler' })).toHaveFocus();
  });

  it('offers no other answer than its two buttons', () => {
    setup();
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('cancels with Escape, but not while the action runs', async () => {
    const user = userEvent.setup();
    const { onCancel } = setup();
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);

    cleanup();
    const running = setup({ loading: true });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(running.onCancel).not.toHaveBeenCalled();
  });
});
