import { RADIUS_PX, whose } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import {
  Image,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type ViewStyle,
} from 'react-native';

import { Text, semantic } from '@klasso/ui-mobile';
import { SPOTS } from '@/lib/illustrations';
import { useTopEdge } from '@/lib/phone-edges';
import { useTenantStore } from '@/lib/tenant/store';
import { useKeyboardOpen } from '@/lib/use-keyboard-open';

/** The mark of Klasso, as on the launch screen of the phone. */
const KLASSO_MARK: ImageSourcePropType = require('../../assets/splash.png');
const LOGO_SIDE = 44;
/** The picture takes the top third of the screen, and no more than it was drawn for. */
const SHARE_OF_THE_SCREEN = 1 / 3;
const LARGEST_PICTURE = 280;
const SMALLEST_PICTURE = 120;
const MARGIN = 24;

/** The one column of these screens: 28 rem at most, in the middle of a wide screen. */
export const COLUMN: ViewStyle = { width: '100%', maxWidth: 448, alignSelf: 'center' };

/**
 * Top of the screens before the sign-in: the gate of the school on the paper, then whose app it
 * is: the logo and the name of the establishment when its code was given, Klasso otherwise.
 */
export function LoginHero() {
  const { t } = useTranslation();
  const school = useTenantStore((s) => s.name);
  const logoUrl = useTenantStore((s) => s.brand?.logoUrl ?? null);
  const name = school ?? t('common.appName');

  return (
    // The picture brings its own room below it.
    <View style={[COLUMN, { paddingHorizontal: MARGIN }]}>
      <GatePicture />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            accessibilityLabel={t('auth.logo', whose(name))}
            style={{
              width: LOGO_SIDE,
              height: LOGO_SIDE,
              borderRadius: RADIUS_PX.control,
              backgroundColor: semantic.card,
            }}
          />
        ) : null}
        {school ? null : (
          <Image source={KLASSO_MARK} alt="" style={{ width: LOGO_SIDE, height: LOGO_SIDE }} />
        )}
        <View style={{ flexShrink: 1 }}>
          <Text variant="section">{name}</Text>
          <Text variant="hint" tone="muted">
            {school ? t('auth.poweredBy') : t('auth.tagline')}
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * The picture only decorates: a screen reader skips it. It gives its place to the form while the
 * keyboard is open, so that the fields and the button stay above it on a small phone.
 */
function GatePicture() {
  const { width, height } = useWindowDimensions();
  const top = useTopEdge();
  const isTyping = useKeyboardOpen();
  const room = Math.min(height * SHARE_OF_THE_SCREEN - top, width - 2 * MARGIN, LARGEST_PICTURE);
  const side = Math.max(SMALLEST_PICTURE, Math.round(room));
  if (isTyping) return <View style={{ height: top + MARGIN }} />;
  return (
    <Image
      source={SPOTS['entree-portail']}
      resizeMode="contain"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: side, height: side, marginTop: top, alignSelf: 'center' }}
    />
  );
}
