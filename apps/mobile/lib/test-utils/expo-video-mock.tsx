/**
 * Stand-in for expo-video in unit tests, where no film plays:
 * `jest.mock('expo-video', () => jest.requireActual('@/lib/test-utils/expo-video-mock'))`.
 * A player records what it is asked and tells its listeners, as the real one does.
 */
import { useRef } from 'react';
import { View, type ViewProps } from 'react-native';

type Listener = (news: { isPlaying: boolean }) => void;

export interface FakePlayer {
  source: unknown;
  loop: boolean;
  muted: boolean;
  playing: boolean;
  currentTime: number;
  duration: number;
  play: () => void;
  pause: () => void;
  replay: () => void;
  addListener: (event: string, listener: Listener) => { remove: () => void };
}

/** The players made since the last `forgetPlayers`, in the order of the films on the screen. */
export const players: FakePlayer[] = [];

export function forgetPlayers(): void {
  players.length = 0;
}

function playerOf(source: unknown): FakePlayer {
  const listeners = new Set<Listener>();
  const player: FakePlayer = {
    source,
    loop: false,
    muted: false,
    playing: false,
    currentTime: 0,
    duration: 4,
    play: jest.fn(() => turn(true)),
    pause: jest.fn(() => turn(false)),
    replay: jest.fn(() => {
      player.currentTime = 0;
      turn(true);
    }),
    addListener: (_, listener) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
  };
  function turn(isPlaying: boolean) {
    player.playing = isPlaying;
    listeners.forEach((listener) => listener({ isPlaying }));
  }
  return player;
}

export function useVideoPlayer(source: unknown, setUp?: (player: FakePlayer) => void): FakePlayer {
  const made = useRef<FakePlayer | null>(null);
  if (!made.current) {
    made.current = playerOf(source);
    setUp?.(made.current);
    players.push(made.current);
  }
  return made.current;
}

export function VideoView({ style }: ViewProps & { player: FakePlayer }) {
  return <View style={style} />;
}
