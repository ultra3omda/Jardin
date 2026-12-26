/** The head of a screen, a notice, and what a screen shows when it has nothing or failed. */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text as PlainText, type TextStyle, type ViewStyle } from 'react-native';

import {
  DirectionProvider,
  EmptyState,
  ErrorState,
  Notice,
  ScreenHeader,
  semantic,
  statusColors,
} from '@klasso/ui-mobile';
import { Notice as AppNotice, NoticeText } from '@/components/ui/notice';
import { render, type Screen } from '@/lib/test-utils/render';

jest.mock('expo-router', () => ({ Link: () => null }));

const lineOf = (screen: Screen, text: string): TextStyle => {
  const [line] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children.includes(text),
  );
  return StyleSheet.flatten<TextStyle>(line!.props.style as TextStyle);
};
const drawings = (screen: Screen) =>
  screen.root.findAll((node) => node.type === Ionicons).map(({ props }) => props.name as string);

describe('the head of a screen', () => {
  it('writes its title in Fraunces, as the one heading of the screen', async () => {
    const screen = await render(<ScreenHeader title="Cahier de liaison" />);

    expect(screen.allByRole('header', 'Cahier de liaison')).toHaveLength(1);
    expect(lineOf(screen, 'Cahier de liaison')).toMatchObject({
      fontFamily: 'Fraunces-SemiBold',
      fontSize: 28,
      lineHeight: 34,
      color: semantic.text,
    });
  });

  it.each(['help', 'subtitle'] as const)('has one sentence of help under it (%s)', async (prop) => {
    const screen = await render(<ScreenHeader title="Élèves" {...{ [prop]: '124 inscrits' }} />);

    expect(screen.texts()).toEqual(['Élèves', '124 inscrits']);
    expect(lineOf(screen, '124 inscrits')).toMatchObject({
      fontSize: 14,
      color: semantic.textMuted,
    });
  });

  it.each(['actions', 'right'] as const)('puts what can be done at the end (%s)', async (prop) => {
    const screen = await render(
      <ScreenHeader title="Élèves" {...{ [prop]: <PlainText>Ajouter</PlainText> }} />,
    );

    expect(screen.texts()).toEqual(['Élèves', 'Ajouter']);
  });

  it('has no way back unless it is given one', async () => {
    const screen = await render(<ScreenHeader title="Accueil" />);

    expect(screen.allByRole('button')).toHaveLength(0);
  });

  it('leads back with an arrow that has a name and the room of a finger', async () => {
    const onBack = jest.fn();
    const screen = await render(<ScreenHeader title="Adam" onBack={onBack} backLabel="Retour" />);

    const arrow = screen.byRole('button', 'Retour');
    expect(StyleSheet.flatten(arrow.props.style as ViewStyle)).toMatchObject({
      minWidth: 48,
      minHeight: 48,
    });
    await screen.press('Retour');
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('points the arrow the other way where the page reads from the right', async () => {
    const screen = await render(
      <DirectionProvider value>
        <ScreenHeader title="آدم" onBack={jest.fn()} backLabel="رجوع" />
      </DirectionProvider>,
    );

    const [arrow] = screen.root.findAll((node) => node.type === Ionicons);
    expect(StyleSheet.flatten(arrow.props.style as TextStyle).transform).toEqual([{ scaleX: -1 }]);
  });
});

describe('a notice', () => {
  const boxOf = (screen: Screen) => {
    const [box] = screen.root.findAll(
      (node) => typeof node.type === 'string' && node.props.accessibilityRole === 'alert',
    );
    return StyleSheet.flatten(box.props.style as ViewStyle);
  };

  it.each([
    ['info', 'information-circle-outline'],
    ['positive', 'checkmark-outline'],
    ['caution', 'time-outline'],
    ['negative', 'warning-outline'],
    ['neutral', 'information-circle-outline'],
  ] as const)('« %s » has its shape and its soft colour', async (role, glyph) => {
    const screen = await render(
      <Notice role={role} accessibilityRole="alert">
        Les données sont effacées chaque nuit.
      </Notice>,
    );

    expect(boxOf(screen).backgroundColor).toBe(statusColors[role].bg);
    expect(drawings(screen)).toEqual([glyph]);
    expect(lineOf(screen, 'Les données sont effacées chaque nuit.').color).toBe(
      statusColors[role].fg,
    );
  });

  it('is something to know when nothing else is said: a demo school is not an error', async () => {
    const screen = await render(<Notice accessibilityRole="alert">École de démonstration.</Notice>);

    expect(boxOf(screen).backgroundColor).toBe(statusColors.info.bg);
  });

  it('has a title, a sentence and what it leads to', async () => {
    const onAction = jest.fn();
    const screen = await render(
      <Notice
        role="negative"
        title="La liste n'a pas pu être chargée."
        actionLabel="Réessayer"
        onAction={onAction}
      >
        Vérifiez votre connexion.
      </Notice>,
    );

    expect(screen.texts()).toEqual([
      "La liste n'a pas pu être chargée.",
      'Vérifiez votre connexion.',
      'Réessayer',
    ]);
    await screen.press('Réessayer');
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  describe('of the app', () => {
    it.each([
      ['error', 'negative'],
      ['info', 'info'],
      ['success', 'positive'],
    ] as const)('« %s » is drawn by the one of the design system', async (tone, role) => {
      const screen = await render(
        <AppNotice tone={tone} text="Le paiement a été refusé.">
          <NoticeText tone={tone} text="Aucune somme n'a été prélevée." />
        </AppNotice>,
      );

      expect(screen.texts()).toEqual([
        'Le paiement a été refusé.',
        "Aucune somme n'a été prélevée.",
      ]);
      expect(screen.allByRole('alert')).toHaveLength(1);
      expect(boxOf(screen).backgroundColor).toBe(statusColors[role].bg);
      expect(lineOf(screen, 'Le paiement a été refusé.').color).toBe(statusColors[role].fg);
      expect(lineOf(screen, "Aucune somme n'a été prélevée.").color).toBe(statusColors[role].fg);
    });
  });
});

describe('nothing to show', () => {
  it('has a title and a sentence, in the fonts of a card', async () => {
    const screen = await render(
      <EmptyState title="Aucun message pour l'instant" description="Écrivez à l'enseignante." />,
    );

    expect(screen.texts()).toEqual(["Aucun message pour l'instant", "Écrivez à l'enseignante."]);
    expect(lineOf(screen, "Aucun message pour l'instant")).toMatchObject({
      fontFamily: 'PublicSans-SemiBold',
      fontSize: 16,
    });
    expect(lineOf(screen, "Écrivez à l'enseignante.")).toMatchObject({
      fontSize: 16,
      color: semantic.textMuted,
    });
  });

  it('keeps the drawing its screen gave by the name of the font', async () => {
    const screen = await render(<EmptyState title="Aucune annonce" icon="megaphone-outline" />);

    expect(drawings(screen)).toEqual(['megaphone-outline']);
  });

  it('shows a picture of the app in place of the drawing', async () => {
    const screen = await render(<EmptyState title="Aucun message" picture={{ uri: 'picture' }} />);

    expect(screen.root.findAll((node) => node.type === 'Image')).toHaveLength(1);
    expect(screen.texts()).toEqual(['Aucun message']);
    expect(drawings(screen)).toEqual([]);
  });

  it('offers the button that fills it', async () => {
    const onAction = jest.fn();
    const screen = await render(
      <EmptyState title="Aucun message" actionLabel="Écrire un message" onAction={onAction} />,
    );

    await screen.press('Écrire un message');

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('has no button without something to do', async () => {
    const screen = await render(<EmptyState title="Aucun message" actionLabel="Écrire" />);

    expect(screen.allByRole('button')).toHaveLength(0);
  });
});

describe('a failure', () => {
  it('is read out at once, with the words of the app when the screen gives none', async () => {
    const screen = await render(<ErrorState />);

    expect(screen.allByRole('alert')).toHaveLength(1);
    expect(screen.texts()).toEqual(['Une erreur est survenue.']);
    expect(drawings(screen)).toEqual(['warning-outline']);
  });

  it('offers to try again', async () => {
    const onRetry = jest.fn();
    const screen = await render(<ErrorState message="Liste indisponible." onRetry={onRetry} />);

    await screen.press('Réessayer');

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.texts()).toEqual(['Liste indisponible.', 'Réessayer']);
  });
});
