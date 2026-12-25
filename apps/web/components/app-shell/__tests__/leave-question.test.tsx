import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MouseEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NOTHING_UNSAVED, useUnsavedWork } from '@/lib/ui/unsaved-work';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

import { LeaveQuestion } from '../leave-question';

const opened = vi.fn();

/** A page with something typed on it, and the ways out of it. */
function Page({ isUnsaved = true, isSaving = false }) {
  useUnsavedChanges(isUnsaved, isSaving);
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    opened(event.currentTarget.getAttribute('href'));
  };
  return (
    <>
      <a href="/fr/dashboard" onClick={open}>
        <span>Accueil</span>
      </a>
      <a href="#contenu" onClick={open}>
        Aller au contenu
      </a>
      <a href="/fr/legal/terms" target="_blank" rel="noreferrer" onClick={open}>
        Conditions
      </a>
      <a href="/modele.csv" download onClick={open}>
        Modèle
      </a>
      <a href="mailto:direction@ecole.example" onClick={open}>
        Écrire
      </a>
      <LeaveQuestion />
    </>
  );
}

const question = () => screen.queryByRole('dialog', { name: 'Quitter sans enregistrer ?' });
const answer = (name: string) => within(question()!).getByRole('button', { name });

/** The history of the browser, as Chrome and Edge tell it to the page. */
function fakeHistory() {
  const navigation = Object.assign(new EventTarget(), { traverseTo: vi.fn() });
  vi.stubGlobal('navigation', navigation);
  const move = (details = {}, options = { cancelable: true }) => {
    const event = Object.assign(new Event('navigate', options), {
      navigationType: 'traverse',
      userInitiated: true,
      destination: { key: 'page-before' },
      ...details,
    });
    act(() => void navigation.dispatchEvent(event));
    return { isHeldBack: event.defaultPrevented };
  };
  return { move, traverseTo: navigation.traverseTo };
}

beforeEach(() => window.history.replaceState(null, '', '/fr/absences'));
afterEach(() => {
  opened.mockReset();
  useUnsavedWork.setState(NOTHING_UNSAVED);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Leaving a page', () => {
  it('goes at once when everything is saved', async () => {
    render(<Page isUnsaved={false} />);

    await userEvent.click(screen.getByText('Accueil'));

    expect(question()).toBeNull();
    expect(opened).toHaveBeenCalledWith('/fr/dashboard');
  });

  it('asks first when something is not saved, and stays there if they want', async () => {
    render(<Page />);

    await userEvent.click(screen.getByText('Accueil'));
    expect(question()).toHaveTextContent("n'est pas enregistré : il sera perdu");
    expect(opened).not.toHaveBeenCalled();
    await userEvent.click(answer('Rester'));

    expect(question()).toBeNull();
    expect(opened).not.toHaveBeenCalled();
  });

  it('follows the link once they agree to lose it, and asks again the next time', async () => {
    render(<Page />);

    await userEvent.click(screen.getByText('Accueil'));
    await userEvent.click(answer('Quitter sans enregistrer'));

    expect(opened).toHaveBeenCalledOnce();
    expect(opened).toHaveBeenCalledWith('/fr/dashboard');
    expect(question()).toBeNull();

    await userEvent.click(screen.getByText('Accueil'));
    expect(question()).toBeInTheDocument();
  });

  it('waits for what is being saved instead of asking, then goes', async () => {
    const { rerender } = render(<Page isSaving />);

    await userEvent.click(screen.getByText('Accueil'));
    expect(question()).toBeNull();
    expect(opened).not.toHaveBeenCalled();

    rerender(<Page isUnsaved={false} />);
    expect(opened).toHaveBeenCalledOnce();
    expect(question()).toBeNull();
  });

  it('asks when what was being saved is refused', async () => {
    const { rerender } = render(<Page isSaving />);
    await userEvent.click(screen.getByText('Accueil'));

    rerender(<Page />);

    expect(question()).toBeInTheDocument();
    expect(opened).not.toHaveBeenCalled();
  });

  it('asks when saving takes too long', () => {
    vi.useFakeTimers();
    render(<Page isSaving />);
    fireEvent.click(screen.getByText('Accueil'));
    expect(question()).toBeNull();

    act(() => void vi.advanceTimersByTime(2_000));

    expect(question()).toBeInTheDocument();
  });

  it('forgets the question when the page goes away by itself', async () => {
    const { rerender } = render(<Page />);
    await userEvent.click(screen.getByText('Accueil'));

    rerender(<Page isUnsaved={false} />);

    expect(question()).toBeNull();
    expect(opened).not.toHaveBeenCalled();
  });

  it.each(['Aller au contenu', 'Conditions', 'Modèle', 'Écrire'])(
    'asks nothing for what leaves the page as it is: %s',
    async (name) => {
      render(<Page />);

      await userEvent.click(screen.getByText(name));

      expect(question()).toBeNull();
      expect(opened).toHaveBeenCalledOnce();
    },
  );

  it('asks nothing for a link opened in another tab with the keyboard', async () => {
    render(<Page />);
    const user = userEvent.setup();

    await user.keyboard('{Control>}');
    await user.click(screen.getByText('Accueil'));
    await user.keyboard('{/Control}');

    expect(question()).toBeNull();
    expect(opened).toHaveBeenCalledOnce();
  });

  it('asks before the page that the back button leads to', async () => {
    const history = fakeHistory();
    render(<Page />);

    expect(history.move()).toEqual({ isHeldBack: true });
    await userEvent.click(answer('Quitter sans enregistrer'));

    expect(history.traverseTo).toHaveBeenCalledWith('page-before');
    // The browser says so again for the move that was just agreed.
    expect(history.move({ userInitiated: false })).toEqual({ isHeldBack: false });
    expect(question()).toBeNull();
  });

  it('leaves alone the moves it cannot hold back, and those of a saved page', () => {
    const history = fakeHistory();
    const { rerender } = render(<Page />);
    expect(history.move({}, { cancelable: false })).toEqual({ isHeldBack: false });
    expect(history.move({ navigationType: 'push' })).toEqual({ isHeldBack: false });
    expect(question()).toBeNull();

    rerender(<Page isUnsaved={false} />);
    expect(history.move()).toEqual({ isHeldBack: false });
  });
});
