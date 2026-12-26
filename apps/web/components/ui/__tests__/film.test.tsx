import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Film } from '@/components/ui/film';

type Seen = (entries: { isIntersecting: boolean }[]) => void;

let seen: Seen = () => undefined;
const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();

/** What the person asked of their device. */
function withLessMovement(isAsked: boolean) {
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: isAsked } as MediaQueryList);
}

beforeEach(() => {
  // Nobody watches the screen until a film asks for it.
  seen = () => undefined;
  // jsdom plays nothing: the film only records what it is asked.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: Seen) {
        seen = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  withLessMovement(false);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  play.mockClear();
  pause.mockClear();
});

const show = () =>
  render(<Film name="scene-famille" pauseLabel="Mettre en pause" playLabel="Relancer" />);

describe('A film of Klasso', () => {
  it('shows its first frame and downloads nothing until it plays', () => {
    const { container } = show();

    const film = container.querySelector('video');
    expect(film).toHaveAttribute('poster', '/illustrations/films/scene-famille.webp');
    expect(film).toHaveAttribute('preload', 'none');
    expect(film?.querySelector('source')).toHaveAttribute(
      'src',
      '/illustrations/films/scene-famille.mp4',
    );
  });

  it('keeps its place before it arrives, and stays out of the way of a screen reader', () => {
    const { container } = show();

    const film = container.querySelector('video');
    expect(film).toHaveAttribute('width', '1112');
    expect(film).toHaveAttribute('height', '834');
    expect(film).toHaveAttribute('aria-hidden', 'true');
  });

  it('plays when it comes on the screen, and stops when it leaves it', () => {
    show();
    expect(play).not.toHaveBeenCalled();

    act(() => seen([{ isIntersecting: true }]));
    expect(play).toHaveBeenCalledTimes(1);

    act(() => seen([{ isIntersecting: false }]));
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('never starts by itself for somebody who asked for less movement', () => {
    withLessMovement(true);
    show();

    act(() => seen([{ isIntersecting: true }]));

    expect(play).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Relancer' })).toBeInTheDocument();
  });

  it('can be stopped by anybody, and started again', () => {
    const { container } = show();
    const film = container.querySelector('video') as HTMLVideoElement;
    act(() => seen([{ isIntersecting: true }]));
    fireEvent.play(film);

    fireEvent.click(screen.getByRole('button', { name: 'Mettre en pause' }));
    expect(pause).toHaveBeenCalledTimes(1);
    fireEvent.pause(film);

    play.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Relancer' }));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('plays on request even for somebody who asked for less movement', () => {
    withLessMovement(true);
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Relancer' }));

    expect(play).toHaveBeenCalledTimes(1);
  });
});
