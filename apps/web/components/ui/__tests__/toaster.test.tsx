import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TOAST_DURATION_MS, useToastStore, type ToastVariant } from '@/lib/ui/use-toast';

import { Modal } from '../modal';
import { Toaster } from '../toaster';

const say = (message: string, variant: ToastVariant) =>
  act(() => useToastStore.getState().push(message, variant));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

/** The page and its messages, with a form that opens over it and another over the form. */
function Page({ open = 0 }: { open?: number }) {
  const [closed, setClosed] = useState(false);
  return (
    <>
      <main>La liste</main>
      <Modal open={open > 0 && !closed} title="Nouvelle visite" onClose={() => setClosed(true)}>
        <input aria-label="Motif" />
        <Modal open={open > 1} title="Confirmer" size="sm" onClose={() => {}}>
          <button type="button">Oui</button>
        </Modal>
      </Modal>
      <Toaster />
    </>
  );
}

describe('Toaster', () => {
  beforeEach(() => {
    useToastStore.getState().clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('has its live regions in the page before the first message', () => {
    render(<Page />);
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('reads a failure out at once, and leaves it until it is closed', () => {
    render(<Page />);
    say('Enregistrement impossible. Réessayez.', 'error');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Enregistrement impossible. Réessayez.');

    wait(10 * TOAST_DURATION_MS);
    expect(alert).toHaveTextContent('Enregistrement impossible. Réessayez.');

    fireEvent.click(within(alert).getByRole('button', { name: 'Fermer le message' }));
    expect(alert).toBeEmptyDOMElement();
  });

  it('takes a confirmation away by itself, after enough time to read it', () => {
    render(<Page />);
    say('Visite enregistrée', 'success');
    const status = screen.getByRole('status');
    wait(TOAST_DURATION_MS - 1);
    expect(status).toHaveTextContent('Visite enregistrée');
    wait(1);
    expect(status).toBeEmptyDOMElement();
  });

  it.each([
    ['the pointer', fireEvent.mouseEnter, fireEvent.mouseLeave],
    ['the focus', fireEvent.focus, fireEvent.blur],
  ])('waits while %s is on the message', (_what, enter, leave) => {
    render(<Page />);
    say('Visite enregistrée', 'success');
    const button = screen.getByRole('button', { name: 'Fermer le message' });
    enter(button.parentElement as HTMLElement);
    wait(3 * TOAST_DURATION_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Visite enregistrée');
    leave(button.parentElement as HTMLElement);
    wait(TOAST_DURATION_MS);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('shows the messages inside the open dialog: the page behind it is hidden and inert', () => {
    render(<Page open={1} />);
    say('Enregistrement impossible. Réessayez.', 'error');
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle visite' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Enregistrement impossible.');
    expect(screen.getAllByText('Enregistrement impossible. Réessayez.')).toHaveLength(1);
  });

  it('shows them in the front one when a dialog covers another', () => {
    const { rerender } = render(<Page open={1} />);
    rerender(<Page open={2} />);
    say('Suppression impossible', 'error');
    const front = screen.getByRole('dialog', { name: 'Confirmer' });
    expect(within(front).getByText('Suppression impossible')).toBeInTheDocument();
  });

  it('gives them back to the page when the dialog closes, in a region that was already there', () => {
    render(<Page open={1} />);
    const regionOfPage = screen.getAllByRole('alert').find((region) => !region.closest('dialog'));
    say('Enregistrement impossible', 'error');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la fenêtre' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('Enregistrement impossible');
    expect(screen.getByRole('alert')).toBe(regionOfPage);
  });

  it('does not close the dialog when a message in it is pressed', () => {
    render(<Page open={1} />);
    say('Enregistrement impossible', 'error');
    const message = screen.getByText('Enregistrement impossible');
    fireEvent.mouseDown(message);
    fireEvent.click(message);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer le message' }));
    expect(screen.getByRole('dialog', { name: 'Nouvelle visite' })).toBeInTheDocument();
    expect(screen.queryByText('Enregistrement impossible')).toBeNull();
  });

  it('forgets everything when the session ends, so the next person reads nothing of it', () => {
    const { unmount } = render(<Page />);
    say('Le paiement de la famille a été refusé', 'error');
    unmount();
    expect(useToastStore.getState().toasts).toEqual([]);
  });

  it('works in strict mode too', () => {
    render(
      <StrictMode>
        <Page open={1} />
      </StrictMode>,
    );
    say('Enregistrement impossible', 'error');
    const dialog = screen.getByRole('dialog', { name: 'Nouvelle visite' });
    expect(within(dialog).getByText('Enregistrement impossible')).toBeInTheDocument();
  });
});
