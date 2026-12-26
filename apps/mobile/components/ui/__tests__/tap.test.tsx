/** The one thing that is pressed: it answers under the finger, on an iPhone as on Android. */
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Platform, StyleSheet, Text, type ViewStyle } from 'react-native';

import { Card, Tap, ThemeProvider, buildTheme, haptic, semantic } from '@klasso/ui-mobile';
import { pulses } from '@/lib/test-utils/pulses';
import { render, type Screen } from '@/lib/test-utils/render';

const onPress = jest.fn();
const open = <Text>Ouvrir</Text>;

/** The element that is pressed, before the phone draws it: its style still waits for a finger. */
const pressable = (screen: Screen) =>
  screen.root.findAll((node) => typeof node.props.style === 'function').slice(-1)[0];

/** What the element looks like at rest, then with a finger on it. */
function looks(screen: Screen): Record<'atRest' | 'pressed', ViewStyle> {
  const { style } = pressable(screen).props as {
    style: (state: { pressed: boolean }) => ViewStyle;
  };
  return {
    atRest: StyleSheet.flatten(style({ pressed: false })),
    pressed: StyleSheet.flatten(style({ pressed: true })),
  };
}

const reducingAnimations = (isReduced: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);

afterEach(async () => {
  jest.restoreAllMocks();
  onPress.mockReset();
  // The next test starts from a phone that moves as usual.
  reducingAnimations(false);
  await render(<Tap>{open}</Tap>);
  jest.restoreAllMocks();
});

it('is a button to a screen reader, and can be pressed', async () => {
  const screen = await render(<Tap onPress={onPress}>{open}</Tap>);

  await screen.press('Ouvrir');

  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.byRole('button', 'Ouvrir').props.accessibilityState).toMatchObject({
    disabled: false,
  });
});

it('takes another role and a name', async () => {
  const screen = await render(
    <Tap accessibilityRole="link" accessibilityLabel="Ouvrir la facture 12" onPress={onPress}>
      {open}
    </Tap>,
  );

  expect(screen.allByRole('link', 'Ouvrir la facture 12')).toHaveLength(1);
});

it('leaves room for a finger, whatever is drawn in it', async () => {
  const screen = await render(<Tap>{open}</Tap>);

  expect(looks(screen).atRest).toMatchObject({ minWidth: 48, minHeight: 48 });
});

describe('with a finger on it', () => {
  it('takes the soft colour of the school and shrinks a little', async () => {
    const school = buildTheme('#6d3fc4');
    const screen = await render(
      <ThemeProvider value={school}>
        <Tap style={{ backgroundColor: semantic.card, padding: 8 }}>{open}</Tap>
      </ThemeProvider>,
    );

    const { atRest, pressed } = looks(screen);
    expect(atRest).toMatchObject({ backgroundColor: semantic.card, padding: 8 });
    expect(atRest.transform).toBeUndefined();
    expect(pressed).toMatchObject({
      backgroundColor: school.primaryTint,
      padding: 8,
      transform: [{ scale: 0.98 }],
    });
  });

  it('takes the sunken paper where it is asked', async () => {
    const screen = await render(<Tap tint="sunken">{open}</Tap>);

    expect(looks(screen).pressed.backgroundColor).toBe(semantic.sunken);
  });

  it('leaves the colour to a style that sees to it itself', async () => {
    const screen = await render(
      <Tap tint="none" style={({ pressed }) => ({ borderWidth: pressed ? 2 : 1 })}>
        {open}
      </Tap>,
    );

    const { atRest, pressed } = looks(screen);
    expect(atRest.borderWidth).toBe(1);
    expect(pressed.borderWidth).toBe(2);
    expect(pressed.backgroundColor).toBeUndefined();
  });

  it('tells its children, which may change with it', async () => {
    const screen = await render(
      <Tap>{({ pressed }) => <Text>{pressed ? 'tenu' : 'libre'}</Text>}</Tap>,
    );

    expect(screen.texts()).toEqual(['libre']);
  });

  it('does not move on a phone that reduces animations, and still changes colour', async () => {
    reducingAnimations(true);
    const screen = await render(<Tap>{open}</Tap>);

    const { pressed } = looks(screen);
    expect(pressed.transform).toBeUndefined();
    expect(pressed.backgroundColor).toBe(semantic.actionSoft);
  });
});

describe('on Android', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));

  it('ripples in the colour it takes', async () => {
    const screen = await render(<Tap tint="sunken">{open}</Tap>);

    expect(pressable(screen).props.android_ripple).toEqual({
      color: semantic.sunken,
    });
  });
});

describe.each(['ios', 'android'] as const)('under the finger, on %s', (phone) => {
  it('ticks when the press changes a state', async () => {
    const felt = pulses(phone);
    const screen = await render(
      <Tap feedback="selection" onPress={onPress}>
        {open}
      </Tap>,
    );

    await screen.press('Ouvrir');

    expect(felt).toEqual(['selection']);
  });

  it('does not tick when nothing asks for it: opening a screen is silent', async () => {
    const felt = pulses(phone);
    const screen = await render(<Tap onPress={onPress}>{open}</Tap>);

    await screen.press('Ouvrir');

    expect(felt).toEqual([]);
  });
});

describe('when it cannot be pressed', () => {
  it('says so and does nothing', async () => {
    const screen = await render(
      <Tap disabled onPress={onPress}>
        {open}
      </Tap>,
    );

    expect(screen.byRole('button', 'Ouvrir').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await screen.press('Ouvrir');
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('the pulse under the finger', () => {
  /** What the phone was asked, by the two doors of expo-haptics. */
  function asked(phone: 'ios' | 'android' | 'web') {
    jest.replaceProperty(Platform, 'OS', phone);
    return {
      selection: jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(),
      notification: jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(),
    };
  }

  /** The one thing these tests ask of Node, whose types the app does not load. */
  const node = process as unknown as Record<
    'on' | 'off',
    (event: 'unhandledRejection', note: (reason: unknown) => void) => void
  >;

  /** Lets a promise nobody waits for be refused, and says whether somebody caught it. */
  async function leftUncaught(act: () => void): Promise<unknown[]> {
    const uncaught: unknown[] = [];
    const note = (reason: unknown) => uncaught.push(reason);
    node.on('unhandledRejection', note);
    try {
      act();
      await new Promise((resolve) => setImmediate(resolve));
    } finally {
      node.off('unhandledRejection', note);
    }
    return uncaught;
  }

  describe.each(['ios', 'android'] as const)('on %s', (phone) => {
    it('is the tick of a selection when a state changes', () => {
      const { selection, notification } = asked(phone);

      haptic('selection');

      expect(selection).toHaveBeenCalledTimes(1);
      expect(notification).not.toHaveBeenCalled();
    });

    it.each([
      ['success', Haptics.NotificationFeedbackType.Success],
      ['warning', Haptics.NotificationFeedbackType.Warning],
    ] as const)('« %s » is the notification of that name', (kind, type) => {
      const { selection, notification } = asked(phone);

      haptic(kind);

      expect(notification.mock.calls).toEqual([[type]]);
      expect(selection).not.toHaveBeenCalled();
    });

    it('does not make the screen wait for the motor', () => {
      asked(phone);

      expect(haptic('success')).toBeUndefined();
    });

    it.each(['selection', 'warning'] as const)(
      'never breaks what was pressed when the phone refuses « %s »',
      async (kind) => {
        const { selection, notification } = asked(phone);
        selection.mockRejectedValue(new Error('no motor'));
        notification.mockRejectedValue(new Error('no motor'));

        expect(await leftUncaught(() => haptic(kind))).toEqual([]);
      },
    );

    it('never breaks what was pressed on a phone that throws at once', async () => {
      const { notification } = asked(phone);
      notification.mockImplementation(() => {
        throw new Error('no motor');
      });

      expect(await leftUncaught(() => haptic('warning'))).toEqual([]);
    });
  });

  it.each(['selection', 'success', 'warning'] as const)(
    '« %s » does nothing in a browser, which would buzz for it',
    (kind) => {
      const { selection, notification } = asked('web');

      haptic(kind);

      expect(selection).not.toHaveBeenCalled();
      expect(notification).not.toHaveBeenCalled();
    },
  );
});

describe('a card', () => {
  const styleOf = (screen: Screen, text: string): ViewStyle => {
    const [card] = screen.root.findAll(
      (node) => (node.type as unknown) === 'View' && node.children.length > 0,
    );
    expect(screen.shows(text)).toBe(true);
    return StyleSheet.flatten(card.props.style as ViewStyle);
  };

  it('is laid flat on the paper: a hairline, no shadow', async () => {
    const screen = await render(
      <Card>
        <Text>Facture 12</Text>
      </Card>,
    );

    const style = styleOf(screen, 'Facture 12');
    expect(style).toMatchObject({
      backgroundColor: semantic.card,
      borderWidth: 1,
      borderColor: semantic.hairline,
      borderRadius: 14,
      padding: 16,
    });
    expect(style.shadowOpacity).toBeUndefined();
    expect(style.elevation).toBeUndefined();
    expect(screen.allByRole('button')).toHaveLength(0);
  });

  it('keeps its accent and the style of its caller', async () => {
    const screen = await render(
      <Card accent={semantic.spark} style={{ marginBottom: 8 }}>
        <Text>Facture 12</Text>
      </Card>,
    );

    expect(styleOf(screen, 'Facture 12')).toMatchObject({
      borderStartWidth: 4,
      borderStartColor: semantic.spark,
      marginBottom: 8,
    });
  });

  it('is a row to press when it opens something', async () => {
    const screen = await render(
      <Card onPress={onPress} accessibilityLabel="Facture 12, à régler">
        <Text>Facture 12</Text>
      </Card>,
    );

    await screen.press('Facture 12, à régler');

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(looks(screen).pressed.backgroundColor).toBe(semantic.actionSoft);
    expect(looks(screen).atRest).toMatchObject({
      borderRadius: 14,
      backgroundColor: semantic.card,
    });
  });
});
