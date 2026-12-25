import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius, tintOf } from '@klasso/ui-mobile';
import type { Closure } from '@/lib/api/cash-register';
import { formatAmount } from '@/lib/school/money';
import { CountVerdict, colourOfCount } from './count-verdict';

/** How the count ended when the cash desk was closed. */
export function ClosedBanner({ result }: { result: Closure }) {
  const { t } = useTranslation();
  const { variance, expectedAmount, countedAmount } = result;
  return (
    <View
      accessibilityRole="alert"
      style={{
        gap: 6,
        backgroundColor: tintOf(colourOfCount(variance)),
        borderRadius: radius.md,
        padding: 14,
        marginBottom: 16,
      }}
    >
      <CountVerdict variance={variance} />
      <Text style={{ fontSize: 13, color: colors.ink[700] }}>
        {t('caisse.comparison', {
          expected: formatAmount(expectedAmount),
          counted: formatAmount(countedAmount),
        })}
      </Text>
    </View>
  );
}
