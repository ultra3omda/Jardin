jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { StyleSheet, Text, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { FormSheet } from '@klasso/ui-mobile';
import { render } from '@/lib/test-utils/render';

const styleOf = (node: ReactTestInstance): ViewStyle =>
  StyleSheet.flatten(node.props.style as ViewStyle) ?? {};

/** The boxes around the form, from the form up to the one that cannot be taller than the screen. */
function boxesUpToTheScreenLimit(form: ReactTestInstance): ReactTestInstance[] {
  const boxes: ReactTestInstance[] = [];
  for (let node = form.parent; node; node = node.parent) {
    if (typeof node.type !== 'string') continue;
    if (styleOf(node).maxHeight) return boxes;
    boxes.push(node);
  }
  throw new Error('Nothing limits the height of the sheet');
}

describe('a form longer than the screen', () => {
  it('scrolls and leaves its buttons on the screen', async () => {
    const screen = await render(
      <FormSheet visible title="Nouvelle entrée" onClose={jest.fn()} footer={<Text>Publier</Text>}>
        <Text>Un long formulaire</Text>
      </FormSheet>,
    );
    const [scrollView] = screen.root.findAll((node) => (node.type as unknown) === 'RCTScrollView');
    if (!scrollView) throw new Error('The form does not scroll');

    // A box keeps the height of its content unless it is told that it may shrink.
    // A scroll view always may: that is in its own style, which the test double lacks.
    expect(boxesUpToTheScreenLimit(scrollView).map((box) => styleOf(box).flexShrink)).toEqual([1]);
  });
});
