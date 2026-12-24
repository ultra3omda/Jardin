/** An answer, a box to tick, a tab: what a screen reader says of it, and what the keyboard does. */
import { Platform, Text } from 'react-native';

import { Choice } from '@klasso/ui-mobile';
import { render } from '@/lib/test-utils/render';

const onPress = jest.fn();
const canteen = <Text>Cantine</Text>;

const inBrowser = () => jest.replaceProperty(Platform, 'OS', 'web');
const keyOf = (key: string, repeat = false) => ({ key, repeat, preventDefault: jest.fn() });

afterEach(() => {
  jest.restoreAllMocks();
  onPress.mockReset();
});

it.each([
  ['radio', { checked: true }],
  ['checkbox', { checked: true }],
  ['tab', { selected: true }],
] as const)('says that a %s is the chosen one', async (role, state) => {
  const screen = await render(
    <Choice role={role} isChosen onPress={onPress}>
      {canteen}
    </Choice>,
  );

  expect(screen.byRole(role, 'Cantine').props.accessibilityState).toMatchObject(state);
});

it('is chosen with a touch', async () => {
  const screen = await render(
    <Choice role="radio" isChosen={false} onPress={onPress}>
      {canteen}
    </Choice>,
  );

  await screen.press('Cantine', 'radio');

  expect(onPress).toHaveBeenCalledTimes(1);
});

describe('in a browser', () => {
  async function pressKey(key: ReturnType<typeof keyOf>, disabled = false) {
    inBrowser();
    const screen = await render(
      <Choice role="checkbox" isChosen={false} onPress={onPress} disabled={disabled}>
        {canteen}
      </Choice>,
    );
    const { onKeyDown } = screen.byRole('checkbox', 'Cantine').props;
    await screen.run(() => (onKeyDown as ((event: object) => void) | undefined)?.(key));
  }

  it('is chosen with the space bar, which then does not scroll the page', async () => {
    const space = keyOf(' ');

    await pressKey(space);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(space.preventDefault).toHaveBeenCalled();
  });

  it('is chosen once when the bar is held down', async () => {
    await pressKey(keyOf(' ', true));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('leaves the other keys to the browser', async () => {
    const tab = keyOf('Tab');

    await pressKey(tab);

    expect(onPress).not.toHaveBeenCalled();
    expect(tab.preventDefault).not.toHaveBeenCalled();
  });

  it('stays as it is when it cannot be chosen', async () => {
    await pressKey(keyOf(' '), true);

    expect(onPress).not.toHaveBeenCalled();
  });
});
