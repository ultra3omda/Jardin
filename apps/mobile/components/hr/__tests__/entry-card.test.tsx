/** An entry of the staff file says its state as every screen does, and opens under the finger. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { statusRoleOf, type StatusDomain } from '@ecole-saas/shared';
import { Platform, StyleSheet, Vibration, type TextStyle, type ViewStyle } from 'react-native';

import { statusColors, type StatusChipProps, type StatusRole } from '@klasso/ui-mobile';
import { render, type Screen } from '@/lib/test-utils/render';
import { EntryCard } from '../entry-card';
import { LEAVE_STATUSES, PAYSLIP_STATUSES, lookOf, standingLook } from '../labels';
import { recorded } from '../recorded';

/** The meaning a chip is given, by its domain or by itself. */
function meaningOf(look: StatusChipProps): StatusRole {
  return look.role ?? statusRoleOf(look.domain, look.value);
}

const chipOf = (screen: Screen, label: string) =>
  screen.root.findAll(
    (node) => typeof node.type === 'string' && node.props.accessibilityLabel === label,
  )[0];

const paperOf = (screen: Screen, label: string) =>
  (StyleSheet.flatten(chipOf(screen, label)?.props.style as ViewStyle) ?? {}).backgroundColor;

const inkOf = (screen: Screen, name: string) => {
  const [word] = screen.byRole('button', name).findAll(({ type }) => type === 'Text');
  return (StyleSheet.flatten(word?.props.style as TextStyle) ?? {}).color;
};

describe('the state of an entry', () => {
  it.each([
    ['PENDING', 'info', 'En attente'],
    ['APPROVED', 'positive', 'Approuvé'],
    ['REJECTED', 'negative', 'Refusé'],
    ['CANCELLED', 'neutral', 'Annulé'],
  ] as const)('a leave %s is %s', (status, meaning, word) => {
    const look = lookOf(LEAVE_STATUSES, 'leave', status);

    expect(look.label).toBe(word);
    expect(meaningOf(look)).toBe(meaning);
  });

  it.each([
    ['DRAFT', 'neutral', 'Brouillon'],
    ['ISSUED', 'positive', 'Émise'],
    ['CANCELLED', 'neutral', 'Annulée'],
  ] as const)('a payslip %s is %s', (status, meaning, word) => {
    const look = lookOf(PAYSLIP_STATUSES, 'payslip', status);

    expect(look.label).toBe(word);
    expect(meaningOf(look)).toBe(meaning);
  });

  it.each([
    ['COMING', 'info', 'À venir'],
    ['RUNNING', 'positive', 'En cours'],
    ['OVER', 'neutral', 'Terminé'],
  ] as const)('a contract %s is %s', (standing, meaning, word) => {
    const look = standingLook(standing);

    expect(look.label).toBe(word);
    expect(meaningOf(look)).toBe(meaning);
  });

  it('shows the code of a state newer than the app, without a colour', () => {
    const look = lookOf(LEAVE_STATUSES, 'leave' satisfies StatusDomain, 'ON_HOLD' as 'PENDING');

    expect(look.label).toBe('ON_HOLD');
    expect(meaningOf(look)).toBe('neutral');
  });

  it('is painted in the colour of its meaning, with its word', async () => {
    const screen = await render(
      <EntryCard
        title="Sonia Ayari"
        status={lookOf(LEAVE_STATUSES, 'leave', 'REJECTED')}
        lines={['Congé payé']}
        name="Sonia Ayari"
      />,
    );

    expect(screen.texts()).toEqual(['Sonia Ayari', 'Refusé', 'Congé payé']);
    expect(paperOf(screen, 'Refusé')).toBe(statusColors.negative.bg);
  });
});

describe('what is done with an entry', () => {
  const status = lookOf(PAYSLIP_STATUSES, 'payslip', 'ISSUED');

  it('a card that opens is pressed as a whole, and says what it opens', async () => {
    const onPress = jest.fn();
    const screen = await render(
      <EntryCard
        title="Novembre 2026"
        status={status}
        lines={[]}
        name="novembre 2026"
        open={{ label: 'Ouvrir', onPress }}
      />,
    );

    expect(screen.allByRole('button')).toHaveLength(1);
    await screen.press('Ouvrir : novembre 2026');

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a card that opens nothing is not pressed', async () => {
    const screen = await render(
      <EntryCard title="CDI" status={standingLook('RUNNING')} lines={[]} name="CDI" />,
    );

    expect(screen.allByRole('button')).toEqual([]);
  });

  it('what removes is written as what needs care, the rest in the colour that acts', async () => {
    const screen = await render(
      <EntryCard
        title="Sonia Ayari"
        status={status}
        lines={[]}
        name="Sonia Ayari"
        actions={[
          { label: 'Modifier', onPress: jest.fn() },
          { label: 'Supprimer', isDestructive: true, onPress: jest.fn() },
        ]}
      />,
    );

    expect(inkOf(screen, 'Supprimer : Sonia Ayari')).toBe(statusColors.negative.fg);
    expect(inkOf(screen, 'Modifier : Sonia Ayari')).not.toBe(statusColors.negative.fg);
  });
});

describe('what the school has recorded', () => {
  /** The motor of the phone, which has not run yet. */
  function pulses() {
    const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    vibrate.mockClear();
    return vibrate;
  }

  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));
  afterEach(() => jest.restoreAllMocks());

  it('is felt once the answer is there, and gives the answer', async () => {
    const pulse = pulses();

    await expect(recorded(Promise.resolve('done'))).resolves.toBe('done');

    expect(pulse).toHaveBeenCalledTimes(1);
  });

  it('is not felt when the school refused', async () => {
    const pulse = pulses();

    await expect(recorded(Promise.reject(new Error('refused')))).rejects.toThrow('refused');

    expect(pulse).not.toHaveBeenCalled();
  });
});
