import { useTranslation } from 'react-i18next';
import type { ViewProps } from 'react-native';

import { Notice } from '@klasso/ui-mobile';
import { formatAmount } from '@/lib/school/money';

/** Good news, or something to look at. */
export const roleOfCount = (variance: number): 'positive' | 'caution' =>
  variance === 0 ? 'positive' : 'caution';

interface CountVerdictProps {
  variance: number;
  /** What was expected and what was counted, once the cash desk is closed. */
  detail?: string;
  /** `alert` when it has to be read out as soon as it appears. */
  accessibilityRole?: ViewProps['accessibilityRole'];
}

/** Says in words whether the money is all there: a colour alone would not be read by everybody. */
export function CountVerdict({ variance, detail, accessibilityRole }: CountVerdictProps) {
  const { t } = useTranslation();
  const difference = { amount: formatAmount(Math.abs(variance)) };
  return (
    <Notice
      role={roleOfCount(variance)}
      accessibilityRole={accessibilityRole}
      title={
        variance === 0
          ? t('caisse.balanced')
          : t(variance > 0 ? 'caisse.over' : 'caisse.short', difference)
      }
    >
      {detail}
    </Notice>
  );
}
