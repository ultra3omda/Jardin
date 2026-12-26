/** The components of every screen can be read, in the colours of Klasso and in those of a school. */
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import type { JSX } from 'react';
import { ScrollView, StyleSheet, type ViewStyle } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Fab,
  FormField,
  KpiCard,
  Notice,
  Picker,
  ScheduleGrid,
  ScreenHeader,
  StatusChip,
  Text,
  ThemeProvider,
  buildTheme,
  colors,
} from '@klasso/ui-mobile';
import { contrastRatio } from '@klasso/ui-mobile/src/tokens/contrast';
import { render } from '@/lib/test-utils/render';
import { unreadableTexts } from '@/lib/test-utils/unreadable-texts';

const nothing = () => undefined;
const CLASSES = [
  { value: 'cp', label: 'CP', hint: '24 élèves' },
  { value: 'ce1', label: 'CE1' },
];
const MONDAY = { dayOfWeek: 1, periodStart: '08:00', periodEnd: '09:00' };

const MEANINGS = ['positive', 'caution', 'negative', 'info', 'rest', 'neutral'] as const;

function FilledChips() {
  return (
    <>
      {MEANINGS.map((role) => (
        <StatusChip key={role} role={role} filled label="Statut" />
      ))}
    </>
  );
}

function Notices() {
  return (
    <>
      {MEANINGS.filter((role) => role !== 'rest').map((role) => (
        <Notice key={role} role={role} title="Titre">
          Une phrase.
        </Notice>
      ))}
    </>
  );
}

const SHARED: [name: string, element: JSX.Element][] = [
  [
    'a field',
    <FormField label="Téléphone" required placeholder="20 123 456" hint="Huit chiffres" />,
  ],
  ['a refused field', <FormField label="Téléphone" value="20" error="Numéro incomplet" />],
  ['a choice', <Picker label="Classe" required value="" onChange={nothing} options={CLASSES} />],
  [
    'a refused choice',
    <Picker label="Classe" value="cp" onChange={nothing} options={CLASSES} error="À choisir" />,
  ],
  ['the main button', <Button label="Enregistrer" />],
  ['another button', <Button label="Annuler" variant="secondary" />],
  ['a flat button', <Button label="Plus tard" variant="ghost" />],
  ['a delete button', <Button label="Supprimer" variant="danger" />],
  ['the button that adds', <Fab label="Ajouter" extended onPress={nothing} />],
  [
    'a question',
    <ConfirmDialog
      visible
      title="Publier ?"
      message="Visible."
      onConfirm={nothing}
      onCancel={nothing}
    />,
  ],
  [
    'a question before a removal',
    <ConfirmDialog
      visible
      destructive
      title="Supprimer ?"
      message="Définitif."
      onConfirm={nothing}
      onCancel={nothing}
    />,
  ],
  ['the initials of a person', <Avatar initials="LT" />],
  [
    'a figure',
    <Card>
      <KpiCard label="Élèves" value="124" variant="amber" sub="4 classes" />
    </Card>,
  ],
  ['the top of a screen', <ScreenHeader title="Élèves" subtitle="124 inscrits" />],
  ['nothing to show', <EmptyState title="Aucun élève" description="Ajoutez le premier." />],
  ['a failure', <ErrorState onRetry={nothing} />],
  [
    'the top of a page, with its way back',
    <ScreenHeader title="Adam Zouari" help="Petite section" onBack={nothing} backLabel="Retour" />,
  ],
  [
    'nothing to show, and the button that fills it',
    <EmptyState
      title="Aucun message"
      description="Écrivez à l'enseignante."
      actionLabel="Écrire un message"
      onAction={nothing}
    />,
  ],
  ['a status', <StatusChip domain="attendance" value="LATE" label="Retard" />],
  ['a grave status', <StatusChip domain="security" value="HIGH" label="Élevée" />],
  ['a filled status of each meaning', <FilledChips />],
  [
    'a notice',
    <Notice title="École de démonstration." actionLabel="En savoir plus" onAction={nothing}>
      Les données sont effacées chaque nuit.
    </Notice>,
  ],
  ['a notice of each meaning', <Notices />],
  [
    'a row to press',
    <Card onPress={nothing}>
      <Text variant="cardTitle">Facture 12</Text>
      <Text variant="hint" tone="muted">
        À régler avant le 5 janvier
      </Text>
      <Text tone="action">Voir</Text>
    </Card>,
  ],
  [
    'a timetable',
    <ScheduleGrid
      secondary="class"
      slots={[
        { id: 's1', ...MONDAY, subject: 'Mathématiques', className: 'CP', room: 'Salle 2' },
        { id: 's2', ...MONDAY, dayOfWeek: 2, subject: 'Histoire-Géo', className: 'CE1', room: '4' },
        { id: 's3', ...MONDAY, dayOfWeek: 3, subject: 'Éveil', className: 'CE1', room: '4' },
        { id: 's4', ...MONDAY, dayOfWeek: 4, subject: 'Théâtre', className: 'CE1', room: '4' },
      ]}
    />,
  ],
];

describe.each([
  ['Klasso', null],
  ['a school in yellow', '#facc15'],
  ['a school in navy', '#0f172a'],
])('in the colours of %s', (_, brand) => {
  it.each(SHARED)('%s can be read', async (__, element) => {
    const { root } = await render(
      <ThemeProvider value={buildTheme(brand)}>{element}</ThemeProvider>,
    );
    expect(unreadableTexts(root)).toEqual([]);
  });

  it('the list of a choice can be read', async () => {
    const screen = await render(
      <ThemeProvider value={buildTheme(brand)}>
        <Picker label="Classe" value="cp" onChange={nothing} options={CLASSES} />
      </ThemeProvider>,
    );
    await screen.press('Classe. CP');
    expect(unreadableTexts(screen.root)).toEqual([]);

    await screen.type('Rechercher dans la liste', 'zzz');
    expect(screen.shows('Aucun résultat.')).toBe(true);
    expect(unreadableTexts(screen.root)).toEqual([]);
  });
});

it('finds a choice whatever the accents, the case and the order of the words', async () => {
  const people = [
    { value: 'p1', label: 'Hélène Émani', hint: 'helene@example.com' },
    { value: 'p2', label: 'Karim Jaziri', hint: 'karim@example.com' },
  ];
  const screen = await render(
    <Picker label="Parent" value="" onChange={nothing} options={people} placeholder="Choisir" />,
  );
  await screen.press('Parent. Choisir');
  await screen.type('Rechercher dans la liste', 'emani HELENE');

  expect(screen.shows('Hélène Émani')).toBe(true);
  expect(screen.shows('Karim Jaziri')).toBe(false);
});

it('says that a choice cannot be made yet, and does not open it', async () => {
  const screen = await render(
    <Picker
      label="Classe"
      value=""
      onChange={nothing}
      options={CLASSES}
      placeholder="Aucune"
      disabled
    />,
  );

  const field = screen.byRole('button', 'Classe. Aucune');
  expect(field.props.accessibilityState).toMatchObject({ disabled: true });
  await screen.press('Classe. Aucune');

  expect(screen.shows('CE1')).toBe(false);
});

it('lets the keyboard scroll a timetable wider than the screen', async () => {
  const slot = { ...MONDAY, id: 's1', subject: 'Calcul', className: 'CP' };
  const { root } = await render(<ScheduleGrid slots={[slot]} />);

  expect(root.findByType(ScrollView).props.tabIndex).toBe(0);
});

it.each([
  ['a field', <FormField label="Classe" />],
  ['a choice', <Picker label="Classe" value="" onChange={nothing} options={CLASSES} />],
])('shows where %s is', async (_, element) => {
  const { root } = await render(element);
  const borders = root
    .findAll((node) => typeof node.type === 'string')
    .map((node) => StyleSheet.flatten(node.props.style as ViewStyle)?.borderColor)
    .filter((color): color is string => typeof color === 'string');

  expect(borders).toHaveLength(1);
  expect(contrastRatio(borders[0], colors.surface)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(borders[0], colors.paper[50])).toBeGreaterThanOrEqual(3);
});
