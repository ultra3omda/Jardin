/**
 * Stand-in for the part of React Navigation that holds a page while something on it is not
 * saved: in the tests of a screen, no navigator is mounted. `jest.setup.js` puts it in place.
 */
import { useEffect } from 'react';

type OnExit = (exit: { data: { action: object } }) => void;

const holding = new Set<OnExit>();

/** `dispatch` is called once the page is really left. */
export const navigation = {
  dispatch: jest.fn(),
  isFocused: jest.fn(() => true),
  addListener: () => () => undefined,
  getState: () => ({ routes: [] }),
};

export const useNavigation = () => navigation;
export const useIsFocused = () => navigation.isFocused();

export function usePreventRemove(isHeld: boolean, onExit: OnExit): void {
  useEffect(() => {
    if (!isHeld) return undefined;
    holding.add(onExit);
    return () => {
      holding.delete(onExit);
    };
  });
}

/** The arrow of the bar, the gesture or the button of the phone. */
export function goBack(): void {
  const action = { type: 'GO_BACK' };
  if (holding.size === 0) navigation.dispatch(action);
  else holding.forEach((onExit) => onExit({ data: { action } }));
}
