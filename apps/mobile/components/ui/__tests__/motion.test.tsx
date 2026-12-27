/** What moves stops moving for who asked their phone to reduce animations; a short wait shows nothing. */
import { AccessibilityInfo, Animated, StyleSheet, Text, type ViewStyle } from 'react-native';

import { Skeleton, semantic, useDelayedFlag, useReducedMotion } from '@klasso/ui-mobile';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';

type Listener = (isReduced: boolean) => void;

/** The setting of the phone, and what tells the app that it changed. */
function phone(isReduced: boolean) {
  const listeners = new Set<Listener>();
  const remove = jest.fn();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
    event: string,
    listener: Listener,
  ) => {
    if (event === 'reduceMotionChanged') listeners.add(listener);
    return { remove };
  }) as never);
  return { change: (next: boolean) => listeners.forEach((listener) => listener(next)), remove };
}

function Motion() {
  return <Text>{useReducedMotion() ? 'still' : 'moving'}</Text>;
}

afterEach(async () => {
  jest.restoreAllMocks();
  // The next test starts from a phone that moves as usual.
  phone(false);
  await render(<Motion />);
  jest.restoreAllMocks();
});

describe('useReducedMotion', () => {
  it('moves on a phone that asks for nothing', async () => {
    phone(false);
    const screen = await render(<Motion />);

    expect(screen.texts()).toEqual(['moving']);
  });

  it('reads the setting of the phone', async () => {
    phone(true);
    const screen = await render(<Motion />);

    expect(screen.texts()).toEqual(['still']);
  });

  it('follows the setting when it changes, with the app open', async () => {
    const { change } = phone(false);
    const screen = await render(<Motion />);

    await screen.run(() => change(true));
    expect(screen.texts()).toEqual(['still']);

    await screen.run(() => change(false));
    expect(screen.texts()).toEqual(['moving']);
  });

  it('knows it at the first drawing of the next screen', async () => {
    phone(true);
    await render(<Motion />);
    let first = '';
    function Noted() {
      const isReduced = useReducedMotion();
      first ||= isReduced ? 'still' : 'moving';
      return null;
    }

    await render(<Noted />);

    expect(first).toBe('still');
  });

  it('stops listening when the screen closes', async () => {
    const { remove } = phone(false);
    const screen = await render(<Motion />);

    screen.unmount();

    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('moves as usual on a phone that cannot answer', async () => {
    phone(false);
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockRejectedValue(new Error('unknown'));

    const screen = await render(<Motion />);

    expect(screen.texts()).toEqual(['moving']);
  });
});

describe('a skeleton', () => {
  const box = (screen: Screen) =>
    screen.root.findAll((node) => typeof node.type === 'string' && 'onLayout' in node.props)[0];
  const styleOf = (screen: Screen) => StyleSheet.flatten(box(screen).props.style as ViewStyle);
  /** As the phone does once it knows how wide the skeleton is. */
  const laidOut = (screen: Screen, width = 200) =>
    screen.run(() =>
      (box(screen).props.onLayout as (event: object) => void)({
        nativeEvent: { layout: { width, height: 14, x: 0, y: 0 } },
      }),
    );
  const gleams = (screen: Screen) => box(screen).children.length;

  it('is a sunken line, hidden from a screen reader', async () => {
    phone(false);
    const screen = await render(<Skeleton />);

    expect(styleOf(screen)).toMatchObject({
      width: '100%',
      height: 14,
      borderRadius: 6,
      backgroundColor: semantic.sunken,
    });
    expect(box(screen).props.accessibilityElementsHidden).toBe(true);
  });

  it.each([
    ['line', 6],
    ['block', 14],
    ['circle', 999],
    ['pill', 999],
  ] as const)('has the corners of a %s', async (shape, borderRadius) => {
    phone(false);
    const screen = await render(<Skeleton shape={shape} height={32} />);

    expect(styleOf(screen).borderRadius).toBe(borderRadius);
  });

  it('keeps the size, the corners and the style its caller gives', async () => {
    phone(false);
    const screen = await render(
      <Skeleton width="60%" height={20} radius={12} style={{ marginTop: 8 }} />,
    );

    expect(styleOf(screen)).toMatchObject({
      width: '60%',
      height: 20,
      borderRadius: 12,
      marginTop: 8,
    });
  });

  it('is crossed by a gleam, again and again', async () => {
    phone(false);
    const loop = jest.spyOn(Animated, 'loop');
    const screen = await render(<Skeleton />);

    await laidOut(screen);

    expect(gleams(screen)).toBe(1);
    expect(loop).toHaveBeenCalledTimes(1);
  });

  it('stays still on a phone that reduces animations', async () => {
    phone(true);
    const loop = jest.spyOn(Animated, 'loop');
    const screen = await render(<Skeleton />);

    await laidOut(screen);

    expect(gleams(screen)).toBe(0);
    expect(loop).not.toHaveBeenCalled();
  });

  it('stops as soon as the person asks for it', async () => {
    const { change } = phone(false);
    const screen = await render(<Skeleton />);
    await laidOut(screen);

    await screen.run(() => change(true));

    expect(gleams(screen)).toBe(0);
  });
});

describe('useDelayedFlag', () => {
  function Loading({ isLoading, quick }: { isLoading: boolean; quick?: boolean }) {
    const isShown = useDelayedFlag(isLoading, quick ? { delayMs: 50, minMs: 100 } : undefined);
    return <Text>{isShown ? 'skeleton' : 'nothing'}</Text>;
  }

  beforeEach(() => {
    phone(false);
    useFakeClock();
  });

  afterEach(() => jest.useRealTimers());

  it('shows nothing for a wait shorter than 150 ms', async () => {
    const screen = await render(<Loading isLoading />);
    expect(screen.texts()).toEqual(['nothing']);

    await screen.wait(100);
    await screen.update(<Loading isLoading={false} />);
    await screen.wait(1000);

    expect(screen.texts()).toEqual(['nothing']);
  });

  it('shows the skeleton once the wait has lasted 150 ms', async () => {
    const screen = await render(<Loading isLoading />);

    await screen.wait(120);
    expect(screen.texts()).toEqual(['nothing']);

    await screen.wait(40);
    expect(screen.texts()).toEqual(['skeleton']);
  });

  it('keeps a skeleton that came 300 ms at least, so that it does not flicker', async () => {
    const screen = await render(<Loading isLoading />);
    await screen.wait(200);

    await screen.update(<Loading isLoading={false} />);
    await screen.wait(200);
    expect(screen.texts()).toEqual(['skeleton']);

    await screen.wait(120);
    expect(screen.texts()).toEqual(['nothing']);
  });

  it('lets go at once of a skeleton that has been there long enough', async () => {
    const screen = await render(<Loading isLoading />);
    await screen.wait(2000);

    await screen.update(<Loading isLoading={false} />);
    await screen.wait(10);

    expect(screen.texts()).toEqual(['nothing']);
  });

  it('stays when the wait starts again before it left', async () => {
    const screen = await render(<Loading isLoading />);
    await screen.wait(200);
    await screen.update(<Loading isLoading={false} />);
    await screen.wait(50);

    await screen.update(<Loading isLoading />);
    await screen.wait(1000);

    expect(screen.texts()).toEqual(['skeleton']);
  });

  it('takes other durations', async () => {
    const screen = await render(<Loading isLoading quick />);

    await screen.wait(60);
    expect(screen.texts()).toEqual(['skeleton']);

    await screen.update(<Loading isLoading={false} quick />);
    await screen.wait(110);
    expect(screen.texts()).toEqual(['nothing']);
  });
});
