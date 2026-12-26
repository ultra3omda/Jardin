import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, useTheme } from '@klasso/ui-mobile';
import type { AuthTenant, AuthUser } from '@/lib/auth/types';

const PHOTO_SIDE = 64;
/** The initials grow with the text of the phone, as far as they still stand in their circle. */
const LARGEST_INITIALS = 1.3;

interface IdentityProps {
  user: Pick<AuthUser, 'firstName' | 'lastName' | 'role'>;
  school: Pick<AuthTenant, 'name'> | null;
}

/**
 * Who holds the phone: their initials on the soft colour of the school, their name, their role.
 * The name is the title of the page: for those who came from « Plus », the bar above says « Profil ».
 */
export function Identity({ user, school }: IdentityProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase() || 'K';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <View
        style={{
          width: PHOTO_SIDE,
          height: PHOTO_SIDE,
          borderRadius: RADIUS_PX.pill,
          backgroundColor: theme.primaryTint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          variant="section"
          maxFontSizeMultiplier={LARGEST_INITIALS}
          style={{ color: theme.primaryText }}
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {initials}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="title" accessibilityRole="header">
          {user.firstName} {user.lastName}
        </Text>
        <Text variant="hint" tone="muted">
          {t(`profile.roles.${user.role}`)}
        </Text>
        {school ? (
          <Text variant="hint" tone="muted">
            {school.name}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
