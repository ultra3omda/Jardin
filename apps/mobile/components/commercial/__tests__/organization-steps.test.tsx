/** The way of a school to its opening: each step is a shape, a word and a colour. */
import { STATUS_SHAPE } from '@ecole-saas/shared';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import { statusColors, type StatusRole } from '@klasso/ui-mobile';
import { ICON_GLYPHS } from '@klasso/ui-mobile/src/components/icon-glyphs';
import { anOrganization } from '@/__tests__/support/an-organization';
import { DirectionChip } from '@/components/commercial/organization-state';
import { OrganizationSteps } from '@/components/commercial/organization-steps';
import type { OrganizationSummary } from '@/lib/api/commercial';
import '@/lib/i18n';
import { render, type Screen } from '@/lib/test-utils/render';

const NOT_OPEN: Partial<OrganizationSummary> = {
  status: 'PENDING_ONBOARDING',
  onboardingCompleted: false,
};

const stepsOf = (screen: Screen): ReactTestInstance[] =>
  screen.root.findAll(
    ({ type, props }) => typeof type === 'string' && String(props.testID ?? '').startsWith('step-'),
  );

const stepOf = (screen: Screen, name: string): ReactTestInstance => {
  const step = stepsOf(screen).find(({ props }) => props.testID === `step-${name}`);
  if (!step) throw new Error(`No step "${name}"`);
  return step;
};

/** The meaning a step is drawn with: the shape in its round mark, and the colour of both. */
function meaningOf(step: ReactTestInstance): StatusRole | undefined {
  const { name, color } = step.findByType(Ionicons).props as { name: string; color: string };
  const marks = step.findAll(
    ({ type, props }) =>
      typeof type === 'string' &&
      StyleSheet.flatten<ViewStyle>(props.style as ViewStyle)?.backgroundColor !== undefined,
  );
  const grounds = marks.map(
    ({ props }) => StyleSheet.flatten<ViewStyle>(props.style as ViewStyle).backgroundColor,
  );
  return (Object.keys(statusColors) as StatusRole[]).find(
    (role) =>
      ICON_GLYPHS[STATUS_SHAPE[role]] === name &&
      statusColors[role].fg === color &&
      grounds.includes(statusColors[role].bg),
  );
}

const open = (state: Partial<OrganizationSummary> = {}) =>
  render(<OrganizationSteps organization={anOrganization(state)} />);

it('goes from the day of the registration to the opening, each step heard whole', async () => {
  const screen = await open({ ...NOT_OPEN, inviteStatus: 'expired', contractsCount: 0 });

  expect(stepsOf(screen).map(({ props }) => props.accessibilityLabel)).toEqual([
    'Inscription : 01/06/2026',
    'Direction : Invitation expirée',
    'Contrats : 0',
    'Statut : Pas encore ouverte',
  ]);
  expect(stepsOf(screen).every(({ props }) => props.accessible === true)).toBe(true);
});

it('writes the day on the clock of the school, not on the one of the server', async () => {
  // Late in the evening for the server, already the day after in Tunis.
  const screen = await open({ createdAt: '2026-06-01T23:30:00.000Z' });

  expect(stepOf(screen, 'registered').props.accessibilityLabel).toBe('Inscription : 02/06/2026');
});

it('leaves the first step out when the day cannot be read', async () => {
  const screen = await open({ createdAt: '' });

  expect(stepsOf(screen).map(({ props }) => props.testID)).toEqual([
    'step-direction',
    'step-contracts',
    'step-state',
  ]);
});

it.each([
  ['somebody answered the invitation', { inviteStatus: 'consumed' }, 'positive'],
  ['the invitation waits for an answer', { inviteStatus: 'pending' }, 'info'],
  ['the invitation has expired', { inviteStatus: 'expired' }, 'caution'],
  ['nobody was invited', { inviteStatus: null }, 'negative'],
] as const)('says by a shape and a colour that %s', async (_when, state, role) => {
  const screen = await open({ ...NOT_OPEN, ...state });

  expect(meaningOf(stepOf(screen, 'direction'))).toBe(role);
});

it.each([
  ['ACTIVE', 'positive'],
  ['PENDING_ONBOARDING', 'info'],
  ['SUSPENDED', 'negative'],
] as const)('ends on whether the school is open (%s)', async (status, role) => {
  const screen = await open({ status });

  expect(meaningOf(stepOf(screen, 'state'))).toBe(role);
});

it.each([
  [0, 'neutral'],
  [2, 'positive'],
] as const)('does not call a school without a contract late (%i)', async (contractsCount, role) => {
  const screen = await open({ contractsCount });

  expect(meaningOf(stepOf(screen, 'contracts'))).toBe(role);
});

describe('who directs a school, in the list of a salesperson', () => {
  it.each([
    [{ inviteStatus: 'consumed' }, 'Direction active', 'positive'],
    [{ inviteStatus: 'pending' }, 'Invitation en attente', 'info'],
    [{ inviteStatus: 'expired' }, 'Invitation expirée', 'caution'],
    [{ inviteStatus: null }, 'Pas de directeur', 'negative'],
  ] as const)('%j is a chip with its word « %s »', async (state, word, role) => {
    const screen = await render(
      <DirectionChip organization={anOrganization({ ...NOT_OPEN, ...state })} />,
    );

    const chip = screen.byRole('text', word);
    expect(screen.texts()).toEqual([word]);
    expect(StyleSheet.flatten<ViewStyle>(chip.props.style as ViewStyle).backgroundColor).toBe(
      statusColors[role].bg,
    );
    expect(screen.root.findByType(Ionicons).props).toMatchObject({
      name: ICON_GLYPHS[STATUS_SHAPE[role]],
      color: statusColors[role].fg,
    });
  });
});
