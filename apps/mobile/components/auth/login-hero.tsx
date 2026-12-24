import { Image, Text, View, type ImageSourcePropType } from 'react-native';
import { Trans, useTranslation } from 'react-i18next';
import { whose } from '@ecole-saas/shared';
import { ZelligePattern, colors, fonts, useTheme } from '@klasso/ui-mobile';
import { useTenantStore } from '@/lib/tenant/store';

const KLASSO_BOOK: ImageSourcePropType = require('../../assets/notification-icon.png');
const LOGO_FRAME = {
  width: 56,
  height: 56,
  borderRadius: 16,
  backgroundColor: 'rgba(255,255,255,0.18)',
} as const;

/**
 * Top of the login: the logo and name of the establishment when it has chosen
 * its own, in its colours; the Klasso brand otherwise.
 */
export function LoginHero() {
  const { t } = useTranslation();
  const theme = useTheme();
  const school = useTenantStore((s) => s.name);
  const name = school ?? t('common.appName');
  const logoUrl = useTenantStore((s) => s.brand?.logoUrl ?? null);

  return (
    <View
      style={{
        backgroundColor: theme.primaryDark,
        padding: 24,
        paddingTop: 64,
        paddingBottom: 44,
        overflow: 'hidden',
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
      }}
    >
      <ZelligePattern color={colors.gold[100]} opacity={0.12} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            style={LOGO_FRAME}
            accessibilityLabel={t('auth.logo', whose(name))}
          />
        ) : null}
        {school ? null : <KlassoMark />}
        <View style={{ flexShrink: 1 }}>
          <Text style={{ color: colors.white, fontSize: 25, fontFamily: fonts.displayBold }}>
            {name}
          </Text>
          <Text
            style={{
              color: colors.gold[50],
              fontSize: 13,
              marginTop: 2,
              fontFamily: fonts.bodySemibold,
            }}
          >
            {school ? t('auth.poweredBy') : t('auth.tagline')}
          </Text>
        </View>
      </View>
      <Text
        style={{
          color: colors.white,
          fontSize: 25,
          fontFamily: fonts.display,
          lineHeight: 32,
          marginTop: 20,
        }}
      >
        <Trans
          i18nKey="auth.promise"
          components={{
            strong: <Text style={{ color: colors.gold[100], fontFamily: fonts.displayBold }} />,
          }}
        />
      </Text>
    </View>
  );
}

/** The open book of the icon of the app. The name beside it says the rest. */
function KlassoMark() {
  return (
    <View style={[LOGO_FRAME, { alignItems: 'center', justifyContent: 'center' }]}>
      <Image source={KLASSO_BOOK} style={{ width: 32, height: 32 }} alt="" />
    </View>
  );
}
