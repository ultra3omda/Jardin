'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { filmFiles, type FilmName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

/** How much of the film has to be on the screen for it to play. */
const SEEN_FROM = 0.25;

interface FilmProps {
  name: FilmName;
  /** Names of the button, which stops the film or starts it again. */
  pauseLabel: string;
  playLabel: string;
  className?: string;
  /** For a film cut to the shape of its place. */
  videoClassName?: string;
  /** Where the button lies, when the corner of the film is cut off. */
  buttonClassName?: string;
}

/** Plays by itself, plays because somebody asked, or was stopped by somebody. */
type Wish = 'auto' | 'play' | 'pause';

/**
 * A short film of Klasso that plays in a loop, without sound. It only decorates the text beside
 * it. It waits to be on the screen, never starts by itself for somebody who asked their device
 * for less movement, and anybody can stop it: it would otherwise move for as long as the page
 * is open.
 */
export function Film({
  name,
  pauseLabel,
  playLabel,
  className,
  videoClassName,
  buttonClassName,
}: FilmProps) {
  const { video, poster, width, height } = filmFiles(name);
  const film = useRef<HTMLVideoElement>(null);
  const [wish, setWish] = useState<Wish>('auto');
  const [isPlaying, setPlaying] = useState(false);

  useEffect(() => {
    const player = film.current;
    if (!player) return undefined;
    if (wish === 'pause') {
      player.pause();
      return undefined;
    }
    if (wish === 'play') {
      void player.play().catch(() => undefined);
      return undefined;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    // A browser too old to say what is on the screen keeps the first frame.
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void player.play().catch(() => undefined);
        else player.pause();
      },
      { threshold: SEEN_FROM },
    );
    watcher.observe(player);
    return () => watcher.disconnect();
  }, [wish]);

  const Icon = isPlaying ? Pause : Play;
  return (
    <div className={cn('relative overflow-hidden', className)}>
      <video
        ref={film}
        muted
        loop
        playsInline
        preload="none"
        poster={poster}
        width={width}
        height={height}
        aria-hidden="true"
        tabIndex={-1}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={cn('block h-auto w-full', videoClassName)}
      >
        <source src={video} type="video/mp4" />
      </video>
      <button
        type="button"
        onClick={() => setWish(isPlaying ? 'pause' : 'play')}
        aria-label={isPlaying ? pauseLabel : playLabel}
        className={cn(
          'absolute bottom-3 end-3 flex h-11 w-11 items-center justify-center rounded-full bg-night/70 text-on-night backdrop-blur-sm transition hover:bg-night focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-night',
          buttonClassName,
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
