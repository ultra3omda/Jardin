import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { StaffCreateForm } from '../staff-form';
import { CrudModal, type CrudModalProps } from '../crud-modal';

function TeachersPage(props: Partial<CrudModalProps>) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Nouvel enseignant
      </button>
      <CrudModal title="Ajouter un enseignant" {...props} open={open} onClose={close}>
        <StaffCreateForm submitLabel="Créer" pending={false} onSubmit={vi.fn()} onCancel={close} />
      </CrudModal>
    </>
  );
}

async function openForm(props: Partial<CrudModalProps> = {}) {
  const user = userEvent.setup();
  render(<TeachersPage {...props} />);
  const opener = screen.getByRole('button', { name: 'Nouvel enseignant' });
  await user.click(opener);
  return { user, opener };
}

describe('CrudModal', () => {
  it('opens a form as a native modal, on its first field', async () => {
    await openForm();
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Ajouter un enseignant' });
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.open).toBe(true);
    expect(screen.getAllByRole('textbox')[0]).toHaveFocus();
  });

  it('closes with Escape and gives the focus back', async () => {
    const { user, opener } = await openForm();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('reopens an empty form', async () => {
    const { user, opener } = await openForm();
    await user.type(screen.getAllByRole('textbox')[0], 'Leïla');
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    await user.click(opener);
    expect(screen.getAllByRole('textbox')[0]).toHaveValue('');
  });

  it('can protect a long form against a stray Escape', async () => {
    const { user } = await openForm({ dismissible: false });
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
