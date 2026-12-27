import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Closure } from '@/lib/api/cash-register';
import { formatAmount } from '@/lib/school/money';
import { CountVerdict } from './count-verdict';

/** How the count ended when the cash desk was closed. */
export function ClosedBanner({ result }: { result: Closure }) {
  const { t } = useTranslation();
  const { variance, expectedAmount, countedAmount } = result;
  return (
    <View style={{ marginBottom: 16 }}>
      <CountVerdict
        variance={variance}
        accessibilityRole="alert"
        detail={t('caisse.comparison', {
          expected: formatAmount(expectedAmount),
          counted: formatAmount(countedAmount),
        })}
      />
    </View>
  );
}
