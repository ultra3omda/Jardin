/** A status is a shape, a word and a colour, the three together. */
import { STATUS_ROLE, STATUS_SHAPE, type StatusDomain } from '@ecole-saas/shared';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, type ViewStyle } from 'react-native';

import { StatusChip, statusColors, type StatusRole } from '@klasso/ui-mobile';
import { ICON_GLYPHS } from '@klasso/ui-mobile/src/components/icon-glyphs';
import { StateChip } from '@/components/commercial/organization-state';
import '@/lib/i18n';
import { render, type Screen } from '@/lib/test-utils/render';

const ROLES = Object.keys(statusColors) as StatusRole[];

const chipOf = (screen: Screen, word: string) => {
  const chip = screen.byRole('text', word);
  return {
    chip,
    style: StyleSheet.flatten<ViewStyle>(chip.props.style as ViewStyle),
    shape: screen.root.findByType(Ionicons).props,
  };
};

it.each(ROLES)('« %s » has its shape, its word and its colours', async (role) => {
  const screen = await render(<StatusChip role={role} label="Mot" />);

  const { style, shape } = chipOf(screen, 'Mot');
  expect(screen.texts()).toEqual(['Mot']);
  expect(style.backgroundColor).toBe(statusColors[role].bg);
  expect(shape).toMatchObject({
    name: ICON_GLYPHS[STATUS_SHAPE[role]],
    color: statusColors[role].fg,
  });
});

it('is a pill no lower than 24, which grows with the text', async () => {
  const screen = await render(<StatusChip role="positive" label="Présent" />);

  const { style } = chipOf(screen, 'Présent');
  expect(style).toMatchObject({ minHeight: 24, borderRadius: 999 });
  expect(style.height).toBeUndefined();
});

it('is read out as its word alone', async () => {
  const screen = await render(<StatusChip role="caution" label="Retard" />);

  const { chip } = chipOf(screen, 'Retard');
  expect(chip.props).toMatchObject({ accessible: true, accessibilityLabel: 'Retard' });
});

describe('from the value the database holds', () => {
  const EVERY_STATUS = (Object.keys(STATUS_ROLE) as StatusDomain[]).flatMap((domain) =>
    Object.entries(STATUS_ROLE[domain]).map(([value, role]) => [domain, value, role] as const),
  );

  it.each(EVERY_STATUS)('%s %s is « %s »', async (domain, value, role) => {
    const screen = await render(<StatusChip domain={domain} value={value} label="Mot" />);

    const { style, shape } = chipOf(screen, 'Mot');
    const isFilled = style.backgroundColor === statusColors[role].solid;
    expect([statusColors[role].bg, statusColors[role].solid]).toContain(style.backgroundColor);
    expect(shape.color).toBe(isFilled ? statusColors[role].onSolid : statusColors[role].fg);
  });

  it('shows without a colour a status newer than this version of the app', async () => {
    const screen = await render(<StatusChip domain="invoice" value="DISPUTED" label="Contestée" />);

    expect(chipOf(screen, 'Contestée').style.backgroundColor).toBe(statusColors.neutral.bg);
  });

  it.each([
    ['discipline', 'SUSPENSION'],
    ['security', 'HIGH'],
  ] as const)('fills the gravest: %s %s', async (domain, value) => {
    const screen = await render(<StatusChip domain={domain} value={value} label="Grave" />);

    const { style, shape } = chipOf(screen, 'Grave');
    expect(style.backgroundColor).toBe(statusColors.negative.solid);
    expect(shape.color).toBe(statusColors.negative.onSolid);
  });
});

it('is filled or not when the screen says so', async () => {
  const filled = await render(<StatusChip role="caution" filled label="Plein" />);
  const plain = await render(
    <StatusChip domain="security" value="HIGH" filled={false} label="Doux" />,
  );

  expect(chipOf(filled, 'Plein').style.backgroundColor).toBe(statusColors.caution.solid);
  expect(chipOf(plain, 'Doux').style.backgroundColor).toBe(statusColors.negative.bg);
});

it('says aloud that it changed, where a screen asks for it', async () => {
  const screen = await render(
    <StatusChip role="positive" label="Confirmé" accessibilityLiveRegion="polite" />,
  );

  expect(chipOf(screen, 'Confirmé').chip.props.accessibilityLiveRegion).toBe('polite');
});

describe('the state of a school, in the list of a salesperson', () => {
  it.each([
    ['ACTIVE', 'Ouverte', 'positive'],
    ['PENDING_ONBOARDING', 'Pas encore ouverte', 'info'],
    ['SUSPENDED', 'Suspendue', 'negative'],
  ] as const)('%s keeps its word « %s »', async (status, word, role) => {
    const screen = await render(<StateChip status={status} />);

    expect(screen.texts()).toEqual([word]);
    expect(chipOf(screen, word).style.backgroundColor).toBe(statusColors[role].bg);
  });
});
