import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { RADIUS_PX, isoDateIn } from '@ecole-saas/shared';
import { Card, Icon, StatusChip, Text, semantic } from '@klasso/ui-mobile';
import type { CashMovement, CashSession } from '@/lib/api/cash-register';
import { clockTimeIn, formatDay, formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount, signedAmount } from '@/lib/school/money';

/** Side of the mark that says whether money came in or went out. */
const KIND_MARK = 36;
/** The height of a row of the team (MASTER.md § 3). */
const ROW_HEIGHT = 56;

const LINE: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: 12,
};

const ABOVE: ViewStyle = { borderTopWidth: 1, borderTopColor: semantic.hairline };

/** What the open cash desk should hold, and why. */
export function SessionSummary({ session }: { session: CashSession }) {
  const { t } = useTranslation();
  const zone = useSchoolTimeZone();
  const { openedAt, openedByName, openingFloat, movements, liveExpected } = session;
  const moment = formatMoment(openedAt, zone);
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 8 }}>
        <StatusChip domain="cashSession" value="OPEN" label={t('caisse.isOpen')} />
        <Text variant="hint" tone="muted">
          {openedByName
            ? t('caisse.openedBy', { moment, name: openedByName })
            : t('caisse.openedOn', { moment })}
        </Text>
      </View>
      {/* One statement, as on paper: what was there, what came in, what went out, what is left. */}
      <Card style={{ gap: 12 }}>
        <Total label={t('caisse.float')} amount={openingFloat} />
        <Total label={t('caisse.totals.INCOME')} amount={session.totalIncome} />
        <Total label={t('caisse.totals.EXPENSE')} amount={session.totalExpense} />
        <Total label={t('caisse.expected')} amount={liveExpected} isMain />
      </Card>

      <View style={{ gap: 12, marginTop: 8 }}>
        <Text variant="section" accessibilityRole="header">
          {t('caisse.movements', { number: movements.length })}
        </Text>
        {movements.length === 0 ? (
          <Text variant="hint" tone="muted">
            {t('caisse.noMovement')}
          </Text>
        ) : (
          <Card style={{ paddingVertical: 0 }}>
            {movements.map((movement, index) => (
              <MovementRow key={movement.id} movement={movement} isFirst={index === 0} />
            ))}
          </Card>
        )}
      </View>
    </View>
  );
}

interface TotalProps {
  label: string;
  amount: number;
  /** The amount people come for. */
  isMain?: boolean;
}

/** A line of the statement. An amount is a figure in ink: no colour says what it is. */
function Total({ label, amount, isMain = false }: TotalProps) {
  return (
    <View style={isMain ? [LINE, ABOVE, { paddingTop: 12 }] : LINE}>
      <Text
        variant={isMain ? 'cardTitle' : 'body'}
        tone={isMain ? 'default' : 'muted'}
        style={{ flex: 1 }}
      >
        {label}
      </Text>
      <Text variant={isMain ? 'section' : 'body'}>{formatAmount(amount)}</Text>
    </View>
  );
}

function MovementRow({ movement, isFirst }: { movement: CashMovement; isFirst: boolean }) {
  const { t } = useTranslation();
  const zone = useSchoolTimeZone();
  const { kind, label, amount, createdAt, createdByName } = movement;
  const isIncome = kind === 'INCOME';
  const at = new Date(createdAt);
  const moment = t('common.momentAt', {
    day: formatDay(isoDateIn(zone, at)),
    time: clockTimeIn(zone, at),
  });
  const recorded = listOf(createdByName ? [moment, createdByName] : [moment]);
  return (
    <View
      accessible
      accessibilityLabel={listOf([
        t(`caisse.kinds.${kind}`),
        label,
        formatAmount(amount),
        recorded,
      ])}
      style={[
        { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
        { minHeight: ROW_HEIGHT, paddingVertical: 12 },
        isFirst ? null : ABOVE,
      ]}
    >
      <View
        style={{
          width: KIND_MARK,
          height: KIND_MARK,
          borderRadius: RADIUS_PX.control,
          backgroundColor: semantic.sunken,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={isIncome ? 'arrow-down' : 'arrow-up'} tone="muted" />
      </View>
      {/* The amounts stand in a column at the end; who and when have the whole width under them. */}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={LINE}>
          <Text style={{ flex: 1 }}>{label}</Text>
          <Text variant="cardTitle">{signedAmount(amount, isIncome)}</Text>
        </View>
        <Text variant="hint" tone="muted">
          {recorded}
        </Text>
      </View>
    </View>
  );
}
