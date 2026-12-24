import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius, tintOf } from '@klasso/ui-mobile';
import type { CloseSessionResult } from '@/lib/api/cash-register';
import { formatAmount } from '@/lib/school/money';

/** Less than half a millime: the count is right. */
const NO_DIFFERENCE = 0.0005;

/** How the count ended when the cash desk was closed. */
export function ClosedBanner({ result }: { result: CloseSessionResult }) {
  const { t } = useTranslation();
  const { variance, expectedAmount, countedAmount } = result;
  const isBalanced = Math.abs(variance) < NO_DIFFERENCE;
  const color = isBalanced ? colors.success : colors.warning;
  const difference = { amount: formatAmount(Math.abs(variance)) };
  const verdict = isBalanced
    ? t('caisse.balanced')
    : t(variance > 0 ? 'caisse.over' : 'caisse.short', difference);
  return (
    <View
      accessibilityRole="alert"
      style={{
        gap: 6,
        backgroundColor: tintOf(color),
        borderRadius: radius.md,
        padding: 14,
        marginBottom: 16,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={isBalanced ? 'checkmark-circle' : 'alert-circle'} size={18} color={color} />
        <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color }}>{verdict}</Text>
      </View>
      <Text style={{ fontSize: 13, color: colors.ink[700] }}>
        {t('caisse.comparison', {
          expected: formatAmount(expectedAmount),
          counted: formatAmount(countedAmount),
        })}
      </Text>
    </View>
  );
}
