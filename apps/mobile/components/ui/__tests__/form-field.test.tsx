/** FormField is the text input of every write form: marks, invoices, cash register… */
import { useState } from 'react';
import type { KeyboardTypeOptions } from 'react-native';
import { FormField, Tap, ThemeProvider, buildTheme, statusColors } from '@klasso/ui-mobile';
import { StyleSheet, Text, type TextStyle, type ViewStyle } from 'react-native';
import { render, type Screen } from '@/lib/test-utils/render';

function Field({ keyboardType }: { keyboardType?: KeyboardTypeOptions }) {
  const [value, setValue] = useState('');
  return (
    <FormField label="Montant" value={value} onChangeText={setValue} keyboardType={keyboardType} />
  );
}

it('reads a decimal comma as a decimal point, never as nothing', async () => {
  const screen = await render(<Field keyboardType="decimal-pad" />);

  await screen.type('Montant', '150,500');

  expect(screen.field('Montant').props.value).toBe('150.500');
});

it('leaves ordinary text alone', async () => {
  const screen = await render(<Field />);

  await screen.type('Montant', 'Cantine, avril');

  expect(screen.field('Montant').props.value).toBe('Cantine, avril');
});

/** The frame drawn around what is typed. */
const frameOf = (screen: Screen): ViewStyle =>
  StyleSheet.flatten(screen.field('Montant').parent!.parent!.props.style as ViewStyle);

describe('what a field says', () => {
  it('writes its label and what is typed in 16 points, large enough for a parent', async () => {
    const screen = await render(<FormField label="Montant" value="12" hint="En dinars" />);

    const sizeOf = (text: string) => {
      const [line] = screen.root.findAll(
        ({ type, children }) => (type as unknown) === 'Text' && children[0] === text,
      );
      return StyleSheet.flatten(line!.props.style as TextStyle).fontSize;
    };
    expect(sizeOf('Montant')).toBe(16);
    expect(sizeOf('En dinars')).toBe(14);
    expect(StyleSheet.flatten(screen.field('Montant').props.style as TextStyle).fontSize).toBe(16);
  });

  it('says an error under the field, in the colour of what needs an action, and to the field', async () => {
    const screen = await render(<FormField label="Montant" value="" error="Indiquez un montant." />);

    expect(screen.shows('Indiquez un montant.')).toBe(true);
    expect(frameOf(screen).borderColor).toBe(statusColors.negative.fg);
    expect(screen.field('Montant').props.accessibilityHint).toBe('Indiquez un montant.');
    // A form says its refusal in a notice: the field does not say it a second time aloud.
    expect(screen.allByRole('alert')).toHaveLength(0);
  });

  it('reads the error out when nothing else on the screen says it', async () => {
    const screen = await render(
      <FormField label="Montant" value="" error="Indiquez un montant." announcesError />,
    );

    expect(screen.byRole('alert').children.join('')).toBe('Indiquez un montant.');
  });

  it('shows where the typing goes, in the colour of the school', async () => {
    const school = buildTheme('#7e22ce');
    const screen = await render(
      <ThemeProvider value={school}>
        <FormField label="Montant" value="" />
      </ThemeProvider>,
    );
    expect(frameOf(screen).borderColor).not.toBe(school.primary);

    const { onFocus } = screen.field('Montant').props as { onFocus: (event: object) => void };
    await screen.run(() => onFocus({}));

    expect(frameOf(screen)).toMatchObject({ borderColor: school.primary, outlineWidth: 2 });
  });

  it('holds what stands at its end, inside its frame', async () => {
    const show = jest.fn();
    const screen = await render(
      <FormField
        label="Montant"
        value=""
        trailing={
          <Tap onPress={show} accessibilityLabel="Afficher">
            <Text>A</Text>
          </Tap>
        }
      />,
    );

    await screen.press('Afficher');

    expect(show).toHaveBeenCalledTimes(1);
    expect(frameOf(screen).flexDirection).toBe('row');
  });
});
