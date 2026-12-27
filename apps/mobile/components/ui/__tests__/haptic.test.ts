/** The pulse under the finger: which one the phone is asked for, and what happens when it refuses. */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { haptic } from '@klasso/ui-mobile';

afterEach(() => jest.restoreAllMocks());

/** What the phone was asked, by the three doors of expo-haptics. */
function asked(phone: 'ios' | 'android' | 'web') {
  jest.replaceProperty(Platform, 'OS', phone);
  return {
    selection: jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(),
    notification: jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(),
    impact: jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(),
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

  // The light impact of Android has the wave of a selection: a save would feel like a choice.
  it('tells a save from a choice: it is never a mere impact', () => {
    const { impact, notification } = asked(phone);

    haptic('success');

    expect(impact).not.toHaveBeenCalled();
    expect(notification).toHaveBeenCalledTimes(1);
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
    const { selection, notification, impact } = asked('web');

    haptic(kind);

    expect(selection).not.toHaveBeenCalled();
    expect(notification).not.toHaveBeenCalled();
    expect(impact).not.toHaveBeenCalled();
  },
);
