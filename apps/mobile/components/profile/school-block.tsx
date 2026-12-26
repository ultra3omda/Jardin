import { RADIUS_PX, whose, type TenantBrand } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';

import { ICON_SIZE, Icon, Text, semantic, useTheme } from '@klasso/ui-mobile';
import type { AuthTenant } from '@/lib/auth/types';

const LOGO_SIDE = 48;

/** The school of the person: its logo, its name, what it is, and the code that opens it. */
export function SchoolBlock({ school }: { school: AuthTenant }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const logoUrl = (school.brand as Partial<TenantBrand> | null)?.logoUrl ?? null;
  const frame = { width: LOGO_SIDE, height: LOGO_SIDE, borderRadius: RADIUS_PX.control };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {logoUrl ? (
        <Image
          source={{ uri: logoUrl }}
          style={[frame, { backgroundColor: semantic.sunken }]}
          accessibilityLabel={t('profile.schoolLogo', whose(school.name))}
        />
      ) : (
        <View
          style={[
            frame,
            { backgroundColor: theme.primaryTint, alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          <Icon name="school" size={ICON_SIZE.button} color={theme.primaryText} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="cardTitle">{school.name}</Text>
        <Text variant="hint" tone="muted">
          {t(`profile.schoolTypes.${school.type}`)}
        </Text>
        <Text variant="hint" tone="muted">
          {t('profile.schoolCode', { code: school.slug })}
        </Text>
      </View>
    </View>
  );
}
