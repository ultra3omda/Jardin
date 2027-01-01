import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@klasso/ui-mobile';
import { TickBox } from '@/components/ui/tick-box';

interface AccessChoiceProps {
  hasAccess: boolean;
  onChange: (hasAccess: boolean) => void;
}

/** Whether a new employee opens Klasso: a cleaner or a guard may only be on the payroll. */
export function AccessChoice({ hasAccess, onChange }: AccessChoiceProps) {
  const { t } = useTranslation();
  return (
    <View style={{ marginBottom: 16 }}>
      <TickBox
        name={t('accounts.giveAccess')}
        isTicked={hasAccess}
        onToggle={() => onChange(!hasAccess)}
      >
        <Text>{t('accounts.giveAccess')}</Text>
      </TickBox>
      {hasAccess ? null : (
        <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
          {t('accounts.withoutAccess')}
        </Text>
      )}
    </View>
  );
}
