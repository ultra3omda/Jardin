import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { formatAmount } from '@/lib/school/money';

/** Good news, or something to look at. */
export const colourOfCount = (variance: number): string =>
  variance === 0 ? colors.success : colors.warning;

/** Says in words whether the money is all there: a colour alone would not be read by everybody. */
export function CountVerdict({ variance }: { variance: number }) {
  const { t } = useTranslation();
  const color = colourOfCount(variance);
  const difference = { amount: formatAmount(Math.abs(variance)) };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons
        name={variance === 0 ? 'checkmark-circle' : 'alert-circle'}
        size={18}
        color={color}
      />
      <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color }}>
        {variance === 0
          ? t('caisse.balanced')
          : t(variance > 0 ? 'caisse.over' : 'caisse.short', difference)}
      </Text>
    </View>
  );
}
