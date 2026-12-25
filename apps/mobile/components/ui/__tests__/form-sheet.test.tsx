jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { Modal, Platform, StyleSheet, Text, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { Choice, ConfirmDialog, FormField, FormSheet, Picker } from '@klasso/ui-mobile';
import { render, type Screen } from '@/lib/test-utils/render';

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

describe('a question asked from a sheet', () => {
  const windows = (screen: Screen) =>
    screen.root.findAll(({ type, props }) => (type as unknown) === Modal && props.visible === true);
  const sheet = (isAsking: boolean, onStay = jest.fn()) => (
    <FormSheet visible title="Le journal" onClose={jest.fn()}>
      <Text>Une ligne par enfant</Text>
      <ConfirmDialog
        visible={isAsking}
        title="Fermer sans enregistrer ?"
        message="Trois lignes seront perdues."
        confirmLabel="Fermer"
        cancelLabel="Rester"
        onConfirm={jest.fn()}
        onCancel={onStay}
      />
    </FormSheet>
  );

  afterEach(() => jest.restoreAllMocks());

  it('is in its window on an iPhone, which cannot close two at once', async () => {
    const onStay = jest.fn();
    const screen = await render(sheet(false, onStay));
    expect(screen.shows('Fermer sans enregistrer ?')).toBe(false);

    await screen.update(sheet(true, onStay));
    expect(screen.shows('Fermer sans enregistrer ?')).toBe(true);
    expect(windows(screen)).toHaveLength(1);
    await screen.press('Rester');
    expect(onStay).toHaveBeenCalledTimes(1);

    await screen.update(sheet(false, onStay));
    expect(screen.shows('Fermer sans enregistrer ?')).toBe(false);
  });

  it('goes with whoever asked it', async () => {
    const screen = await render(sheet(true));

    await screen.update(
      <FormSheet visible title="Le journal" onClose={jest.fn()}>
        <Text>Une ligne par enfant</Text>
      </FormSheet>,
    );

    expect(screen.shows('Fermer sans enregistrer ?')).toBe(false);
  });

  it('has its own window elsewhere, where the way back closes it alone', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const screen = await render(sheet(true));

    expect(windows(screen)).toHaveLength(2);
  });
});

describe('the back button of the phone, on a sheet', () => {
  const QUESTION = 'Fermer sans enregistrer ?';
  const goBack = (screen: Screen) => {
    const [sheet] = screen.root.findAll(({ type }) => (type as unknown) === Modal);
    return screen.run((sheet!.props as { onRequestClose: () => void }).onRequestClose);
  };
  async function openSheet(rest: { hasOwnQuestion?: boolean } = {}) {
    const onClose = jest.fn();
    const screen = await render(
      <FormSheet visible title="Nouvel élève" onClose={onClose} {...rest}>
        <FormField label="Prénom" onChangeText={jest.fn()} />
        <Choice role="radio" isChosen={false} onPress={jest.fn()} accessibilityLabel="Fille" />
        <Picker
          label="Classe"
          value=""
          onChange={jest.fn()}
          options={[{ value: 'a', label: 'CP-A' }]}
        />
      </FormSheet>,
    );
    return { screen, onClose };
  }

  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));
  afterEach(() => jest.restoreAllMocks());

  it('closes it when nothing was typed', async () => {
    const { screen, onClose } = await openSheet();

    await goBack(screen);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.shows(QUESTION)).toBe(false);
  });

  it.each<[string, (screen: Screen) => Promise<void>]>([
    ['a text', (screen) => screen.type('Prénom', 'Lina')],
    ['a choice', (screen) => screen.press('Fille', 'radio')],
    [
      'a choice in a list',
      async (screen) => {
        await screen.press('Classe. Sélectionner…');
        await screen.press('CP-A', 'radio');
      },
    ],
  ])('asks before %s is lost', async (_what, fillIn) => {
    const { screen, onClose } = await openSheet();
    await fillIn(screen);

    await goBack(screen);
    expect(screen.shows(QUESTION)).toBe(true);
    await screen.press('Rester');
    expect(screen.shows(QUESTION)).toBe(false);
    expect(onClose).not.toHaveBeenCalled();

    await goBack(screen);
    await screen.press('Fermer sans enregistrer');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves the question to a sheet that asks its own', async () => {
    const { screen, onClose } = await openSheet({ hasOwnQuestion: true });
    await screen.type('Prénom', 'Lina');

    await goBack(screen);

    expect(screen.shows(QUESTION)).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
