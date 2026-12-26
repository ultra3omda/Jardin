/** The shared components draw their icons as the screens do: by a meaning, in the one table. */
import { Text } from 'react-native';

import {
  EmptyState,
  Fab,
  FormSheet,
  Picker,
  ThemeProvider,
  buildTheme,
  semantic,
} from '@klasso/ui-mobile';
import { iconNamesIn, iconsIn } from '@/lib/test-utils/drawings';
import { render } from '@/lib/test-utils/render';

const nothing = jest.fn();
const CLASSES = [
  { value: 'cp', label: 'CP' },
  { value: 'ce1', label: 'CE1' },
];

describe('the button that adds', () => {
  it('draws a plus, in the colour that reads on the one of the school', async () => {
    const school = buildTheme('#0f172a');
    const screen = await render(
      <ThemeProvider value={school}>
        <Fab label="Ajouter un élève" onPress={nothing} />
      </ThemeProvider>,
    );

    expect(iconsIn(screen.root)).toEqual([
      expect.objectContaining({ name: 'add', size: 26, color: school.onPrimary }),
    ]);
    expect(screen.allByRole('button', 'Ajouter un élève')).toHaveLength(1);
  });

  it('draws the meaning its screen gives', async () => {
    const screen = await render(<Fab label="Écrire" icon="edit" onPress={nothing} />);

    expect(iconNamesIn(screen.root)).toEqual(['edit']);
  });
});

describe('a sheet', () => {
  const sheet = (isBusy: boolean) => (
    <FormSheet visible title="Nouvelle classe" onClose={nothing} isBusy={isBusy}>
      <Text>Formulaire</Text>
    </FormSheet>
  );

  it('closes by a cross with a name, in ink', async () => {
    const screen = await render(sheet(false));

    expect(iconsIn(screen.root)).toEqual([
      expect.objectContaining({ name: 'close', size: 24, color: semantic.textMuted }),
    ]);
    expect(screen.allByRole('button', 'Fermer')).toHaveLength(1);
  });

  it('greys its cross while what it sent is on its way', async () => {
    const screen = await render(sheet(true));

    expect(iconsIn(screen.root)).toEqual([
      expect.objectContaining({ name: 'close', color: semantic.textDisabled }),
    ]);
  });
});

describe('a choice', () => {
  const choice = <Picker label="Classe" value="cp" onChange={nothing} options={CLASSES} />;

  it('shows that it opens', async () => {
    const screen = await render(choice);

    expect(iconsIn(screen.root)).toEqual([
      expect.objectContaining({ name: 'chevron-down', size: 20, color: semantic.textMuted }),
    ]);
  });

  it('once open, has its cross, its magnifier, and a tick on what is chosen', async () => {
    const screen = await render(choice);

    await screen.press('Classe. CP');

    const [, ...inTheList] = iconsIn(screen.root);
    expect(inTheList).toEqual([
      expect.objectContaining({ name: 'close', size: 24, color: semantic.textMuted }),
      expect.objectContaining({ name: 'search', size: 20, color: semantic.textMuted }),
      expect.objectContaining({ name: 'check', size: 20, color: semantic.action }),
    ]);
  });
});

describe('nothing to show', () => {
  it('draws sparkles when its screen says nothing of it', async () => {
    const screen = await render(<EmptyState title="Rien pour l'instant" />);

    expect(iconsIn(screen.root)).toEqual([
      expect.objectContaining({ name: 'sparkles', size: 32, color: semantic.textMuted }),
    ]);
  });
});
