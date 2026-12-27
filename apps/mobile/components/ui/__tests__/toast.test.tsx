/** A word about what has just happened, above the tabs: it comes, stays a moment, and goes. */
import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, type ViewStyle } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { Button, ToastProvider, semantic, useToast, type ToastOptions } from '@klasso/ui-mobile';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';

const SAVED: ToastOptions = { message: 'Appel enregistré' };
const onUndo = jest.fn();
const UNDONE: ToastOptions = {
  message: 'Message supprimé',
  actionLabel: 'Annuler',
  onAction: onUndo,
};

/** A screen with two things that end in a toast. */
function Page({ second = UNDONE }: { second?: ToastOptions }) {
  const toast = useToast();
  return (
    <>
      <Button label="Enregistrer" onPress={() => toast.show(SAVED)} />
      <Button label="Supprimer" variant="secondary" onPress={() => toast.show(second)} />
    </>
  );
}

const inApp = (bottomOffset?: number) => (
  <ToastProvider bottomOffset={bottomOffset}>
    <Page />
  </ToastProvider>
);

const open = (bottomOffset?: number) => render(inApp(bottomOffset));

/**
 * Presses, then lets the toast come in. The test renderer does not redraw what an animation
 * moves: the screen is drawn again to see where it stands.
 */
async function pressAndSee(screen: Screen, name: string, app = inApp()): Promise<void> {
  await screen.press(name);
  await screen.wait(200);
  await screen.update(app);
}

const bar = (screen: Screen) =>
  screen.root.findAll(
    (node) => typeof node.type === 'string' && node.props.accessibilityLiveRegion === 'polite',
  );
const messages = (screen: Screen) =>
  screen.texts().filter((text) => !['Enregistrer', 'Supprimer'].includes(text));

let announce: jest.SpyInstance;

beforeEach(() => {
  useFakeClock();
  // As in a browser: the phone moves the toast by itself, out of the sight of a test.
  jest.replaceProperty(Platform, 'OS', 'web');
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  announce.mockClear();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  onUndo.mockReset();
});

it('shows nothing until something happens', async () => {
  const screen = await open();

  expect(bar(screen)).toHaveLength(0);
});

it('says what has just happened, on the night colour, and tells a screen reader', async () => {
  const screen = await open();

  await pressAndSee(screen, 'Enregistrer');

  expect(messages(screen)).toEqual(['Appel enregistré']);
  const [shown] = bar(screen);
  expect(StyleSheet.flatten(shown.props.style as ViewStyle).backgroundColor).toBe(semantic.night);
  expect(announce).toHaveBeenCalledWith('Appel enregistré');
});

it('goes away by itself after four seconds', async () => {
  const screen = await open();
  await screen.press('Enregistrer');

  await screen.wait(3900);
  expect(messages(screen)).toEqual(['Appel enregistré']);

  await screen.wait(400);
  expect(bar(screen)).toHaveLength(0);
});

it('stays six seconds when there is something to do about it', async () => {
  const screen = await open();
  await screen.press('Supprimer');

  await screen.wait(5900);
  expect(messages(screen)).toEqual(['Message supprimé', 'Annuler']);

  await screen.wait(400);
  expect(bar(screen)).toHaveLength(0);
});

it('does what it offers, then goes', async () => {
  const screen = await open();
  await screen.press('Supprimer');

  await screen.press('Annuler');
  await screen.wait(200);

  expect(onUndo).toHaveBeenCalledTimes(1);
  expect(bar(screen)).toHaveLength(0);
});

it('gives way to the next one: there is one at a time, and each has its full time', async () => {
  const screen = await open();
  await screen.press('Enregistrer');
  await screen.wait(3000);

  await pressAndSee(screen, 'Supprimer');
  expect(bar(screen)).toHaveLength(1);
  expect(messages(screen)).toEqual(['Message supprimé', 'Annuler']);

  // The first one would have gone by now.
  await screen.wait(2000);
  expect(messages(screen)).toEqual(['Message supprimé', 'Annuler']);
  expect(announce.mock.calls.map(([said]) => said)).toEqual([
    'Appel enregistré',
    'Message supprimé',
  ]);
});

it('says the same thing again when it happens again', async () => {
  const screen = await open();
  await screen.press('Enregistrer');
  await screen.wait(3000);

  await pressAndSee(screen, 'Enregistrer');
  await screen.wait(3000);

  expect(messages(screen)).toEqual(['Appel enregistré']);
  expect(announce).toHaveBeenCalledTimes(2);
});

describe('where it stands', () => {
  const bottomOf = (screen: Screen) => {
    const [place] = screen.root.findAll(
      (node) => typeof node.type === 'string' && node.props.pointerEvents === 'box-none',
    );
    return StyleSheet.flatten(place.props.style as ViewStyle).bottom;
  };

  it('is above the bar of the tabs', async () => {
    const screen = await open(64);
    await pressAndSee(screen, 'Enregistrer', inApp(64));

    expect(bottomOf(screen)).toBe(80);
  });

  it('is above the edge of the phone too', async () => {
    const edges = { top: 47, bottom: 34, left: 0, right: 0 };
    const onPhone = (
      <SafeAreaInsetsContext.Provider value={edges}>{inApp(64)}</SafeAreaInsetsContext.Provider>
    );
    const screen = await render(onPhone);
    await pressAndSee(screen, 'Enregistrer', onPhone);

    expect(bottomOf(screen)).toBe(114);
  });
});

describe('how it comes and goes', () => {
  const movement = (screen: Screen) =>
    StyleSheet.flatten(bar(screen)[0].props.style as ViewStyle).transform;

  it('rises into place', async () => {
    const screen = await open();
    await screen.press('Enregistrer');

    const [start] = movement(screen) as { translateY: number }[];
    expect(start.translateY).toBeGreaterThan(7);
    await screen.wait(180);
    await screen.update(inApp());
    expect(movement(screen)).toEqual([{ translateY: 0 }]);
    expect(StyleSheet.flatten(bar(screen)[0].props.style as ViewStyle).opacity).toBe(1);
  });

  it('does not move on a phone that reduces animations', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const screen = await open();
    await pressAndSee(screen, 'Enregistrer');

    expect(movement(screen)).toEqual([]);
    expect(messages(screen)).toEqual(['Appel enregistré']);
  });
});

it('does nothing, and breaks nothing, in an app that has not mounted it yet', async () => {
  function Alone() {
    const toast = useToast();
    useEffect(() => toast.show(SAVED), [toast]);
    return null;
  }

  const screen = await render(<Alone />);

  expect(screen.texts()).toEqual([]);
});
