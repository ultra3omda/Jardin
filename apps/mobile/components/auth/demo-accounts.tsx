import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, colors, radius } from '@klasso/ui-mobile';
import type { DemoPersona } from '@/lib/api/demo-login';
import { getDemoPersonas } from '@/lib/personas';
import { useTenantStore } from '@/lib/tenant/store';

interface DemoAccountsProps {
  onChoose: (persona: DemoPersona) => void;
  /** The account being opened. */
  opening: DemoPersona | null;
  isDisabled: boolean;
}

/** One-tap login as each role of the demonstration school. */
export function DemoAccounts({ onChoose, opening, isDisabled }: DemoAccountsProps) {
  const { t } = useTranslation();
  const tenantSlug = useTenantStore((s) => s.slug);

  return (
    <View
      style={{
        marginTop: 10,
        padding: 16,
        backgroundColor: colors.paper[100],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <Text
        style={{
          fontSize: 13,
          fontWeight: '600',
          color: colors.ink[500],
          textAlign: 'center',
          marginBottom: 4,
        }}
      >
        {t('auth.demo.title')}
      </Text>
      <Text
        style={{
          fontSize: 13,
          lineHeight: 18,
          color: colors.ink[700],
          textAlign: 'center',
          marginBottom: 12,
        }}
      >
        {t('auth.demo.notice')}
      </Text>
      <View style={{ gap: 8 }}>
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
    </View>
  );
}
