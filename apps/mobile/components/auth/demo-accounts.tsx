import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, Text, semantic } from '@klasso/ui-mobile';
import type { DemoPersona } from '@/lib/api/demo-login';
import { getDemoPersonas } from '@/lib/personas';
import { useTenantStore } from '@/lib/tenant/store';

interface DemoAccountsProps {
  onChoose: (persona: DemoPersona) => void;
  /** The account being opened. */
  opening: DemoPersona | null;
  isDisabled: boolean;
}

/**
 * One-tap login as each role of the demonstration school: under a hairline, apart from the
 * sign-in, with outlined buttons. The filled button of the screen stays the one that signs in.
 */
export function DemoAccounts({ onChoose, opening, isDisabled }: DemoAccountsProps) {
  const { t } = useTranslation();
  const tenantSlug = useTenantStore((s) => s.slug);

  return (
    <View
      style={{
        gap: 8,
        marginTop: 8,
        paddingTop: 24,
        borderTopWidth: 1,
        borderTopColor: semantic.hairline,
      }}
    >
      <Text variant="cardTitle" accessibilityRole="header">
        {t('auth.demo.title')}
      </Text>
      <Text variant="hint" tone="muted" style={{ marginBottom: 8 }}>
        {t('auth.demo.notice')}
      </Text>
      {getDemoPersonas(tenantSlug).map((persona) => (
        <Button
          key={persona}
          label={t(`auth.demo.${persona}`)}
          variant="secondary"
          onPress={() => onChoose(persona)}
          loading={opening === persona}
          disabled={isDisabled}
        />
      ))}
    </View>
  );
}
