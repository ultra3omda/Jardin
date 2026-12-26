/** The one orchestrated entrance of the app: the lines of the first screen, once, and never forced. */
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native';

import { Text } from '@klasso/ui-mobile';
import { Arriving, forgetEntrance } from '@/components/dashboard/arriving';
import { render, type Screen } from '@/lib/test-utils/render';

const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => (
    <Arriving key={index} index={index}>
      <Text>{`Ligne ${index + 1}`}</Text>
    </Arriving>
  ));

/** The lines that are brought in: each is held by a view whose presence is animated. */
const arriving = (screen: Screen) =>
  screen.root.findAll(
    (node) =>
      typeof node.type === 'string' &&
      StyleSheet.flatten<ViewStyle>(node.props.style as ViewStyle)?.opacity !== undefined,
  );

const reduceMotion = (isReduced: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);

beforeEach(() => {
  forgetEntrance();
  reduceMotion(false);
});

afterEach(() => jest.restoreAllMocks());

it('brings in the lines of the first display, five at most', async () => {
  const screen = await render(<>{lines(7)}</>);

  expect(arriving(screen)).toHaveLength(5);
  expect(screen.texts()).toHaveLength(7);
});

it('is played once: a screen shown again simply has its lines', async () => {
  await render(<>{lines(3)}</>);

  const again = await render(<>{lines(3)}</>);

  expect(arriving(again)).toEqual([]);
  expect(again.texts()).toEqual(['Ligne 1', 'Ligne 2', 'Ligne 3']);
});

it('moves nothing for somebody who asked their phone for less movement', async () => {
  reduceMotion(true);

  const screen = await render(<>{lines(3)}</>);
  await screen.settle();

  expect(arriving(screen)).toEqual([]);
  expect(screen.texts()).toEqual(['Ligne 1', 'Ligne 2', 'Ligne 3']);
});
