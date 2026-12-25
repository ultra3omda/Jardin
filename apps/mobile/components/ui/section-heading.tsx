import { Text, View } from 'react-native';

import { colors, fonts } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { getTabsForRole } from '@/lib/tabs';
import { WAY_BACK_INSET, WayBack } from './page-header';

interface SectionHeadingProps {
  /** Its folder, as its tab is named. */
  section: string;
  title: string;
  subtitle?: string;
}

/**
 * The title at the top of a section. Who has no tab for it came from their tools or from a
 * shortcut, and an iPhone has no button to go back: the way back is beside the title.
 */
export function SectionHeading({ section, title, subtitle }: SectionHeadingProps) {
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  const hasTab = !role || getTabsForRole(role, school).some(({ name }) => name === section);
  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          // The arrow, and not what surrounds it, is in line with the page.
          marginStart: hasTab ? 0 : -WAY_BACK_INSET,
        }}
      >
        {hasTab ? null : <WayBack />}
        <Text
          accessibilityRole="header"
          style={{
            flexShrink: 1,
            fontSize: 24,
            fontFamily: fonts.displayBold,
            color: colors.ink[900],
          }}
        >
          {title}
        </Text>
      </View>
      {subtitle ? <Text style={{ fontSize: 13, color: colors.ink[500] }}>{subtitle}</Text> : null}
    </View>
  );
}
