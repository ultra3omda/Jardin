import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { clientSources } from '@/lib/api/__tests__/client-sources';

import { Modal, ModalActions } from '../modal';

type ExampleProps = Partial<Omit<ComponentProps<typeof Modal>, 'open' | 'children'>> & {
  onSubmit?: () => void;
};

/** A page with a button that opens a small form, as the real screens do. */
function Example({ onSubmit, onClose, ...props }: ExampleProps) {
  const [open, setOpen] = useState(false);
  const close = () => {
    onClose?.();
    setOpen(false);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Nouvelle classe
      </button>
      <Modal title="Créer une classe" {...props} open={open} onClose={close}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit?.();
          }}
        >
          <input type="hidden" name="schoolYear" value="2026" />
          <label htmlFor="name">Nom</label>
          <input id="name" />
          <label htmlFor="photo">Photo</label>
          <input id="photo" type="file" />
          <ModalActions>
            <button type="button" onClick={close}>
              Annuler
            </button>
            <button type="submit">Créer</button>
          </ModalActions>
        </form>
      </Modal>
    </>
  );
}

async function openExample(props: ExampleProps = {}) {
  const user = userEvent.setup();
  render(<Example {...props} />);
  const opener = screen.getByRole('button', { name: 'Nouvelle classe' });
  await user.click(opener);
  return { user, opener, dialog: screen.getByRole<HTMLDialogElement>('dialog') };
}

describe('Modal', () => {
  it('renders nothing while it is closed', () => {
    render(<Example />);
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    expect(screen.queryByLabelText('Nom')).toBeNull();
  });

  it('is named by its title and described by its description', async () => {
    const { dialog } = await openExample({ description: "Pour l'année en cours." });
    expect(dialog).toHaveAccessibleName('Créer une classe');
    expect(dialog).toHaveAccessibleDescription("Pour l'année en cours.");
    expect(screen.getByRole('heading', { name: 'Créer une classe', level: 2 })).toBeVisible();
  });

  it('has no dangling description reference without a description', async () => {
    const { dialog } = await openExample();
    expect(dialog).not.toHaveAttribute('aria-describedby');
  });

  it('opens as a modal, so the page behind is out of reach', async () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const { dialog } = await openExample();
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
    showModal.mockRestore();
  });

  it('puts the focus in the first field rather than on the close button', async () => {
    await openExample();
    expect(screen.getByLabelText('Nom')).toHaveFocus();
  });

  it('falls back to the close button when the content has nothing to focus', () => {
    render(
      <Modal open title="Détail" onClose={() => {}}>
        <p>Rien à saisir ici.</p>
      </Modal>,
    );
    expect(screen.getByRole('button', { name: 'Fermer la fenêtre' })).toHaveFocus();
  });

  it('gives the focus back to the button that opened it', async () => {
    const { user, opener } = await openExample();
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('keeps the focus where the user is when the parent re-renders', () => {
    const { rerender } = render(
      <Modal open title="Classe" onClose={() => {}}>
        <input aria-label="Nom" />
        <input aria-label="Niveau" />
      </Modal>,
    );
    screen.getByLabelText('Niveau').focus();
    rerender(
      <Modal open title="Classe" onClose={() => {}}>
        <input aria-label="Nom" />
        <input aria-label="Niveau" />
      </Modal>,
    );
    expect(screen.getByLabelText('Niveau')).toHaveFocus();
  });

  it('closes with Escape, once', async () => {
    const onClose = vi.fn();
    const { user } = await openExample({ onClose });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    // The browser also reports the closing afterwards: it must not count twice.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with its close button', async () => {
    const { user } = await openExample();
    await user.click(screen.getByRole('button', { name: 'Fermer la fenêtre' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes when the area around the panel is pressed', async () => {
    const { user, dialog } = await openExample();
    await user.click(dialog);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays open when a text selection started inside ends outside the panel', async () => {
    const { dialog } = await openExample();
    fireEvent.mouseDown(screen.getByLabelText('Nom'));
    fireEvent.mouseUp(dialog);
    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it.each([
    ['it is not dismissible', { dismissible: false }],
    ['the server has not answered', { dismissible: true, isBusy: true }],
  ])('ignores Escape, the area around and the back gesture when %s', async (_when, props) => {
    const { user, dialog } = await openExample(props);
    await user.keyboard('{Escape}');
    await user.click(dialog);
    const backGesture = new Event('cancel', { cancelable: true });
    fireEvent(dialog, backGesture);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(backGesture.defaultPrevented).toBe(true);
  });

  it('keeps what was typed from a slip of Escape, of a finger or of the back gesture', async () => {
    const { user, dialog } = await openExample();
    await user.type(screen.getByLabelText('Nom'), 'CP-A');

    await user.keyboard('{Escape}');
    await user.click(dialog);
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.getByLabelText('Nom')).toHaveValue('CP-A');

    await user.click(screen.getByRole('button', { name: 'Fermer la fenêtre' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('still closes with Escape after a search when it says that nothing can be lost', async () => {
    const { user } = await openExample({ dismissible: true });
    await user.type(screen.getByLabelText('Nom'), 'Lina');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('can always be closed with its own buttons, even when it is not dismissible', async () => {
    const { user } = await openExample({ dismissible: false });
    await user.click(screen.getByRole('button', { name: 'Fermer la fenêtre' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes with the back gesture of a phone', async () => {
    const { dialog } = await openExample();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays open when the file chooser of a field inside is cancelled', async () => {
    await openExample();
    fireEvent(screen.getByLabelText('Photo'), new Event('cancel', { bubbles: true }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('tells the parent when the browser closes it on its own', async () => {
    const onClose = vi.fn();
    const { dialog } = await openExample({ onClose });
    dialog.close();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // Chrome does so at the second press of the back button of a phone, whatever the page answers.
  it('opens again when the browser closes it on its own after something was typed', async () => {
    const onClose = vi.fn();
    const { user, dialog } = await openExample({ onClose });
    await user.type(screen.getByLabelText('Nom'), 'CP-A');

    dialog.close();

    await waitFor(() => expect(dialog).toHaveAttribute('open'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nom')).toHaveValue('CP-A');
    expect(screen.getByLabelText('Nom')).toHaveFocus();
  });

  it('is never told that it may close because nothing is being sent', () => {
    const careless = clientSources
      .filter(({ code }) => /dismissible=\{![\w.]*(isPending|isSaving)\}/.test(code))
      .map(({ path }) => path);

    expect(careless).toEqual([]);
  });

  it('leaves Escape to a control inside that uses it', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Modal open title="Élève" onClose={onClose}>
        <input
          aria-label="Rechercher"
          onKeyDown={(event) => event.key === 'Escape' && event.preventDefault()}
        />
      </Modal>,
    );
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes only the innermost of two nested dialogs with Escape', async () => {
    const user = userEvent.setup();
    const onCloseOuter = vi.fn();
    function Nested() {
      const [confirming, setConfirming] = useState(false);
      return (
        <Modal open title="Modifier" onClose={onCloseOuter}>
          <button type="button" onClick={() => setConfirming(true)}>
            Supprimer
          </button>
          <Modal open={confirming} title="Confirmer ?" onClose={() => setConfirming(false)}>
            <button type="button">Oui</button>
          </Modal>
        </Modal>
      );
    }
    render(<Nested />);
    await user.click(screen.getByRole('button', { name: 'Supprimer' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Confirmer ?' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Modifier' })).toBeInTheDocument();
    expect(onCloseOuter).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Supprimer' })).toHaveFocus();
  });

  it('keeps clicks inside from reaching the row or card that renders it', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    render(
      <div onClick={onRowClick}>
        <Modal open title="Élève" onClose={() => {}}>
          <button type="button">Enregistrer</button>
        </Modal>
      </div>,
    );
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('submits the form from the action bar', async () => {
    const onSubmit = vi.fn();
    const { user } = await openExample({ onSubmit });
    await user.click(screen.getByRole('button', { name: 'Créer' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
